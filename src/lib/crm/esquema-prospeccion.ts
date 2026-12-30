import { sql } from "@/lib/db";
import { CIUDADES } from "./prospeccion/mapas";
import { PRODUCTOS } from "./prospeccion/productos";

/**
 * Prospección y artículos (27-dic-2026). `asegurarEsquema` la corre al final.
 * - Un prospecto es una empresa encontrada en Google Maps, no un contacto:
 *   pasa a `crm_personas` solo cuando responde. El dominio y el teléfono son
 *   únicos, así dos búsquedas no contactan dos veces a la misma empresa.
 * - `asignado_a` es el vendedor que debe llamarla y `plazo_desde`, cuándo empezó
 *   a correr su plazo. `repartido_*` y `turno`
 *   guardan el primer reparto y no cambian: el índice único es el tope diario.
 * - `crm_articulos` lleva el tema, el borrador y el artículo publicado en la
 *   misma fila; los del repositorio siguen en `content/blog`.
 */
export async function prospeccion() {
  await sql`
    CREATE TABLE IF NOT EXISTS crm_busquedas (
      id SERIAL PRIMARY KEY,
      producto TEXT NOT NULL,
      que TEXT NOT NULL,
      ciudad TEXT NOT NULL,
      ubicacion INT NOT NULL,
      activa BOOLEAN NOT NULL DEFAULT TRUE,
      ultima_at TIMESTAMPTZ,
      costo_usd NUMERIC(10,4) NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (producto, que, ubicacion)
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_prospectos (
      id SERIAL PRIMARY KEY,
      busqueda_id INT NOT NULL REFERENCES crm_busquedas(id),
      producto TEXT NOT NULL,
      dominio TEXT UNIQUE,
      url TEXT,
      nombre TEXT NOT NULL,
      ciudad TEXT NOT NULL,
      categoria TEXT,
      telefono TEXT UNIQUE,
      calificacion NUMERIC(2,1),
      resenas INT NOT NULL DEFAULT 0,
      correo TEXT,
      puntos INT,
      razones JSONB NOT NULL DEFAULT '[]',
      resumen TEXT,
      asunto TEXT,
      cuerpo TEXT,
      estado TEXT NOT NULL DEFAULT 'nuevo' CHECK (estado IN ('nuevo', 'listo', 'contactado', 'respondio', 'descartado')),
      motivo TEXT,
      intentos INT NOT NULL DEFAULT 0,
      asignado_a INT REFERENCES crm_usuarios(id),
      plazo_desde TIMESTAMPTZ,
      no_contesta INT NOT NULL DEFAULT 0,
      reasignado INT NOT NULL DEFAULT 0,
      repartido_a INT REFERENCES crm_usuarios(id),
      repartido_dia DATE,
      turno INT,
      contactado_por INT REFERENCES crm_usuarios(id),
      contactado_at TIMESTAMPTZ,
      insistido_at TIMESTAMPTZ,
      persona_id INT REFERENCES crm_personas(id),
      oportunidad_id INT REFERENCES crm_oportunidades(id),
      aprobado_por INT REFERENCES crm_usuarios(id),
      aprobado_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (repartido_a, repartido_dia, turno)
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_prospectos_estado ON crm_prospectos (estado, puntos DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS crm_prospectos_asignado ON crm_prospectos (asignado_a) WHERE estado = 'listo'`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_prospecto_llamadas (
      id SERIAL PRIMARY KEY,
      prospecto_id INT NOT NULL REFERENCES crm_prospectos(id),
      usuario_id INT NOT NULL REFERENCES crm_usuarios(id),
      resultado TEXT NOT NULL CHECK (resultado IN ('no_contesta', 'interesado', 'no_sirve')),
      motivo TEXT,
      nota TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_prospecto_llamadas_prospecto ON crm_prospecto_llamadas (prospecto_id)`;
  await correoFrio();
  // Al catálogo sin precio: lo publica Victor en Productos. Sin su fila, la venta se cotizaría con el precio de ServiNomic.
  await sql`INSERT INTO crm_productos (nombre) SELECT unnest(${Object.values(PRODUCTOS).map((p) => p.nombre)}::text[]) ON CONFLICT (lower(nombre)) DO NOTHING`;
  // Ciudad por fuera y producto por dentro: así los cuatro productos traen leads desde la primera semana.
  const lineas = Object.entries(PRODUCTOS).flatMap(([producto, p]) => p.buscar.map((que) => [producto, que]));
  const semillas = Object.entries(CIUDADES).flatMap(([ciudad, ubicacion]) => lineas.map(([producto, que]) => ({ producto, que, ciudad, ubicacion })));
  await sql`
    INSERT INTO crm_busquedas (producto, que, ciudad, ubicacion)
    SELECT producto, que, ciudad, ubicacion FROM jsonb_to_recordset(${JSON.stringify(semillas)}::jsonb) AS s(producto TEXT, que TEXT, ciudad TEXT, ubicacion INT)
    ON CONFLICT DO NOTHING`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_articulos (
      id SERIAL PRIMARY KEY,
      tema TEXT NOT NULL,
      palabra TEXT NOT NULL UNIQUE,
      volumen INT NOT NULL DEFAULT 0,
      producto TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'tema' CHECK (estado IN ('tema', 'borrador', 'publicado', 'descartado')),
      slug TEXT UNIQUE,
      titulo TEXT,
      descripcion TEXT,
      cuerpo TEXT,
      etiquetas JSONB NOT NULL DEFAULT '[]',
      intentos INT NOT NULL DEFAULT 0,
      escrito_at TIMESTAMPTZ,
      publicado_por INT REFERENCES crm_usuarios(id),
      publicado_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
}

/**
 * El correo que sale solo (prospeccion/envio.ts). La fila se reserva antes de
 * enviar: sus dos UNIQUE impiden escribir dos veces lo mismo a una empresa y
 * pasarse del tope del día aunque corran dos a la vez.
 */
export async function correoFrio() {
  await sql`
    CREATE TABLE IF NOT EXISTS crm_correos_frios (
      id SERIAL PRIMARY KEY,
      prospecto_id INT NOT NULL REFERENCES crm_prospectos(id),
      numero SMALLINT NOT NULL CHECK (numero IN (1, 2)),
      de TEXT NOT NULL,
      para TEXT NOT NULL,
      asunto TEXT NOT NULL,
      cuerpo TEXT NOT NULL,
      dia DATE NOT NULL,
      turno INT NOT NULL,
      hilo TEXT,
      mensaje_id TEXT,
      rebote BOOLEAN NOT NULL DEFAULT FALSE,
      error TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (prospecto_id, numero),
      UNIQUE (dia, turno)
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_correos_frios_hilo ON crm_correos_frios (hilo)`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_correo_respuestas (
      id SERIAL PRIMARY KEY,
      mensaje_id TEXT NOT NULL UNIQUE,
      prospecto_id INT REFERENCES crm_prospectos(id),
      hilo TEXT,
      de TEXT NOT NULL,
      asunto TEXT,
      texto TEXT,
      recibido_at TIMESTAMPTZ NOT NULL,
      clase TEXT CHECK (clase IN ('interesado', 'pregunta', 'no', 'automatica', 'rebote', 'dudosa')),
      tomada_at TIMESTAMPTZ,
      procesada_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_correo_respuestas_prospecto ON crm_correo_respuestas (prospecto_id)`;
  // `valor` es una dirección o un dominio completo, en minúscula.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_no_contactar (
      valor TEXT PRIMARY KEY,
      motivo TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_correo_frio_estado (
      id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      pausado_at TIMESTAMPTZ,
      pausa_motivo TEXT,
      reanudado_at TIMESTAMPTZ,
      ultima_at TIMESTAMPTZ,
      ultimo_error TEXT
    )`;
  await sql`INSERT INTO crm_correo_frio_estado (id) VALUES (1) ON CONFLICT DO NOTHING`;
}
