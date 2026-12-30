import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { bandeja } from "./esquema-bandeja";
import { correoFrio, prospeccion } from "./esquema-prospeccion";
import { medicionWeb } from "./esquema-web";
import { TEXTOS_FLUJO } from "./flujos-textos";
import { adivinarMotivoPerdida, normalizarOrigen, ORIGENES } from "./listas-venta";

/**
 * Las tablas del CRM (docs/crm/spec.md §4). Todas llevan el prefijo `crm_`:
 * `contactos` ya existe y es el formulario de contacto. Las tablas viejas no
 * se tocan; el CRM las referencia por id desde `crm_personas_ref`.
 *
 * Se crean desde el código, como el resto del sitio, pero UNA vez por versión
 * del esquema y no en cada instancia: los `ALTER TABLE … IF NOT EXISTS`
 * bloquean la tabla entera aunque no cambien nada, y el 16-dic-2026 veinticinco
 * instancias arrancando a la vez (la precarga del menú) dejaron la base colgada
 * cinco minutos. Ahora la primera instancia reclama la versión en
 * `crm_esquema`, corre todo y la marca terminada; las demás esperan y siguen.
 *
 * Reglas que viven en la base y no solo en el código:
 * - una oportunidad abierta siempre tiene próximo paso con fecha (CHECK);
 * - la auditoría solo se inserta: un trigger rechaza UPDATE y DELETE;
 * - una referencia a una tabla vieja pertenece a una sola persona (UNIQUE).
 */
let listo: Promise<unknown> | null = null;

export function asegurarEsquema() {
  listo ??= crearUnaVez(versionEsquema()).catch((err) => {
    listo = null;
    throw err;
  });
  return listo;
}

/**
 * La versión es la huella del propio código que crea el esquema: cambiar una
 * tabla cambia la huella y el despliegue nuevo la corre una vez, sin que nadie
 * tenga que acordarse de subir un número.
 */
function versionEsquema(): string {
  const fuente = [crear, migrarEtapas, finanzas, proyectos, acuerdos, comisiones, mensajes, listasVenta, flujos, prospeccion, correoFrio, medicionWeb, bandeja]
    .map((f) => f.toString())
    .join("\n");
  return createHash("sha256").update(fuente).update(JSON.stringify(TEXTOS_FLUJO)).digest("hex").slice(0, 16);
}

const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Corre `hacer` (el esquema) una sola vez por versión aunque arranquen muchas
 * instancias a la vez. Quien gana el INSERT lo corre; las demás esperan a que
 * quede `terminado_at`. Si quien lo corría murió (más de 2 minutos sin
 * terminar), otra lo retoma; si falló, borra su reclamo para que otra
 * reintente. Exportada para probarla con un `hacer` de mentira.
 */
export async function crearUnaVez(version: string, hacer: () => Promise<unknown> = crear, espera = { intentos: 80, ms: 250 }) {
  // Si la tabla ya existe no toma candado sobre ella: es una consulta al catálogo.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_esquema (
      version TEXT PRIMARY KEY,
      empezado_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      terminado_at TIMESTAMPTZ
    )`;
  for (let i = 0; i < espera.intentos; i++) {
    const fila = (await sql<{ terminado: boolean }>`SELECT terminado_at IS NOT NULL AS terminado FROM crm_esquema WHERE version = ${version}`).rows[0];
    if (fila?.terminado) return;
    const reclamo = await sql`
      INSERT INTO crm_esquema (version) VALUES (${version})
      ON CONFLICT (version) DO UPDATE SET empezado_at = NOW()
        WHERE crm_esquema.terminado_at IS NULL AND crm_esquema.empezado_at < NOW() - INTERVAL '2 minutes'
      RETURNING version`;
    if (reclamo.rows.length) {
      try {
        await hacer();
      } catch (e) {
        await sql`DELETE FROM crm_esquema WHERE version = ${version} AND terminado_at IS NULL`.catch(() => {});
        throw e;
      }
      await sql`UPDATE crm_esquema SET terminado_at = NOW() WHERE version = ${version}`;
      return;
    }
    await dormir(espera.ms);
  }
  throw new Error(`El esquema ${version} lo está creando otra instancia y no terminó a tiempo.`);
}

/**
 * Etapas del 6-dic-2026 (etapas.ts): la etapa actual pasa al nombre nuevo; el
 * historial NO se reescribe, así que lo de antes se puede reconstruir. Un «lead»
 * del que ya tenemos correo entra como «con correo». Repetible: tras la primera
 * vez no encuentra filas viejas. Exportada para probarla sin el candado de
 * `asegurarEsquema`.
 */
export async function migrarEtapas() {
  const r = await sql`
    UPDATE crm_oportunidades o SET etapa = CASE o.etapa
        WHEN 'lead' THEN CASE WHEN EXISTS (SELECT 1 FROM crm_personas p WHERE p.id = o.persona_id AND p.correo IS NOT NULL) THEN 'con_correo' ELSE 'nuevo' END
        WHEN 'calificado' THEN 'con_correo'
        WHEN 'diagnostico_agendado' THEN 'llamada1_agendada'
        WHEN 'diagnostico_hecho' THEN 'llamada1_hecha'
        WHEN 'negociacion' THEN 'propuesta'
      END
    WHERE o.etapa IN ('lead', 'calificado', 'diagnostico_agendado', 'diagnostico_hecho', 'negociacion')`;
  return r.rowCount;
}

async function crear() {
  await sql`
    CREATE TABLE IF NOT EXISTS crm_usuarios (
      id SERIAL PRIMARY KEY,
      nombre TEXT NOT NULL,
      correo TEXT UNIQUE NOT NULL,
      tipo TEXT NOT NULL CHECK (tipo IN ('humano', 'agente')),
      rol TEXT NOT NULL,
      hash_clave TEXT,
      activo BOOLEAN NOT NULL DEFAULT TRUE,
      sesion_version INT NOT NULL DEFAULT 1,
      invitacion_hash TEXT,
      invitacion_expira_at TIMESTAMPTZ,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_claves (
      id SERIAL PRIMARY KEY,
      usuario_id INT NOT NULL REFERENCES crm_usuarios(id),
      nombre TEXT NOT NULL,
      prefijo TEXT UNIQUE NOT NULL,
      hash TEXT NOT NULL,
      alcances TEXT[] NOT NULL DEFAULT '{}',
      creada_por INT REFERENCES crm_usuarios(id),
      expira_at TIMESTAMPTZ,
      ultimo_uso_at TIMESTAMPTZ,
      revocada_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_auditoria (
      id BIGSERIAL PRIMARY KEY,
      usuario_id INT REFERENCES crm_usuarios(id),
      origen TEXT NOT NULL CHECK (origen IN ('ui', 'cli', 'agente', 'sistema')),
      accion TEXT NOT NULL,
      entidad TEXT NOT NULL,
      entidad_id TEXT,
      antes JSONB,
      despues JSONB,
      at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_auditoria_entidad ON crm_auditoria (entidad, entidad_id, at)`;
  await sql`
    CREATE OR REPLACE FUNCTION crm_auditoria_inmutable() RETURNS trigger AS $$
    BEGIN
      RAISE EXCEPTION 'crm_auditoria solo admite INSERT';
    END $$ LANGUAGE plpgsql`;
  await sql`
    CREATE OR REPLACE TRIGGER crm_auditoria_inmutable BEFORE UPDATE OR DELETE ON crm_auditoria
    FOR EACH ROW EXECUTE FUNCTION crm_auditoria_inmutable()`;

  await sql`
    CREATE TABLE IF NOT EXISTS crm_idempotencia (
      usuario_id INT NOT NULL REFERENCES crm_usuarios(id),
      clave TEXT NOT NULL,
      estado INT NOT NULL,
      respuesta JSONB NOT NULL,
      at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (usuario_id, clave)
    )`;

  await sql`
    CREATE TABLE IF NOT EXISTS crm_empresas (
      id SERIAL PRIMARY KEY,
      nombre TEXT NOT NULL,
      nit TEXT,
      pais TEXT,
      sector TEXT,
      tamano TEXT,
      sitio TEXT,
      notas TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_empresas_nombre ON crm_empresas (lower(nombre))`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_personas (
      id SERIAL PRIMARY KEY,
      empresa_id INT REFERENCES crm_empresas(id),
      nombre TEXT NOT NULL,
      correo TEXT,
      whatsapp TEXT,
      igsid TEXT,
      usuario_ig TEXT,
      origen TEXT,
      notas TEXT,
      fusionada_en INT REFERENCES crm_personas(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_personas_correo ON crm_personas (lower(correo))`;
  await sql`CREATE INDEX IF NOT EXISTS crm_personas_whatsapp ON crm_personas (whatsapp)`;
  await sql`CREATE INDEX IF NOT EXISTS crm_personas_igsid ON crm_personas (igsid)`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_personas_ref (
      persona_id INT NOT NULL REFERENCES crm_personas(id),
      tabla TEXT NOT NULL,
      ref_id TEXT NOT NULL,
      PRIMARY KEY (tabla, ref_id)
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_personas_ref_persona ON crm_personas_ref (persona_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS crm_oportunidades (
      id SERIAL PRIMARY KEY,
      titulo TEXT NOT NULL,
      empresa_id INT REFERENCES crm_empresas(id),
      persona_id INT REFERENCES crm_personas(id),
      producto_id INT,
      etapa TEXT NOT NULL,
      valor_arranque NUMERIC(14,2),
      valor_mensual NUMERIC(14,2),
      moneda TEXT NOT NULL DEFAULT 'COP',
      responsable_id INT REFERENCES crm_usuarios(id),
      proximo_paso TEXT,
      proximo_paso_at TIMESTAMPTZ,
      motivo_perdida TEXT,
      origen TEXT,
      referido_por INT REFERENCES crm_personas(id),
      clave_legado TEXT UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT crm_oportunidad_proximo_paso CHECK (
        etapa IN ('ganado', 'perdido', 'pausa') OR (proximo_paso IS NOT NULL AND proximo_paso_at IS NOT NULL)
      ),
      CONSTRAINT crm_oportunidad_perdida CHECK (etapa <> 'perdido' OR motivo_perdida IS NOT NULL)
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_oportunidades_etapa ON crm_oportunidades (etapa, proximo_paso_at)`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_etapas_historial (
      id BIGSERIAL PRIMARY KEY,
      oportunidad_id INT NOT NULL REFERENCES crm_oportunidades(id),
      de TEXT,
      a TEXT NOT NULL,
      usuario_id INT REFERENCES crm_usuarios(id),
      at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_etapas_historial_a ON crm_etapas_historial (a, at)`;
  await migrarEtapas();

  await sql`
    CREATE TABLE IF NOT EXISTS crm_tareas (
      id SERIAL PRIMARY KEY,
      titulo TEXT NOT NULL,
      area TEXT NOT NULL,
      entidad TEXT,
      entidad_id TEXT,
      asignada_a INT REFERENCES crm_usuarios(id),
      vence_at TIMESTAMPTZ,
      estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'hecha', 'cancelada')),
      creada_por INT REFERENCES crm_usuarios(id),
      cerrada_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_tareas_abiertas ON crm_tareas (estado, vence_at)`;
  // Tableros por proceso (28-dic-2026, procesos.ts): la etapa solo la llevan las
  // tareas de un área con tablero; `etapa_at` es su último cambio (null = no se ha movido).
  await sql`ALTER TABLE crm_tareas ADD COLUMN IF NOT EXISTS detalle TEXT`;
  await sql`ALTER TABLE crm_tareas ADD COLUMN IF NOT EXISTS etapa TEXT`;
  await sql`ALTER TABLE crm_tareas ADD COLUMN IF NOT EXISTS etapa_at TIMESTAMPTZ`;
  await sql`CREATE INDEX IF NOT EXISTS crm_tareas_proceso ON crm_tareas (area, etapa)`;
  // Metas del mes (28-dic-2026, metas.ts). `actual`: lo escrito a mano, o la última foto de lo que no se puede recalcular.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_metas (
      id SERIAL PRIMARY KEY,
      mes TEXT NOT NULL CHECK (mes ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
      proceso TEXT NOT NULL,
      nombre TEXT NOT NULL,
      medida TEXT NOT NULL,
      unidad TEXT,
      objetivo NUMERIC(16,2) NOT NULL CHECK (objetivo >= 0),
      actual NUMERIC(16,2),
      responsable_id INT REFERENCES crm_usuarios(id),
      recordar_cada INT NOT NULL DEFAULT 7 CHECK (recordar_cada >= 0),
      creada_por INT REFERENCES crm_usuarios(id),
      archivada_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_metas_mes ON crm_metas (mes)`;
  // Lo que se planeó antes de empezar el mes: si el objetivo cambia después, el reporte muestra los dos.
  await sql`ALTER TABLE crm_metas ADD COLUMN IF NOT EXISTS planeado NUMERIC(16,2)`;
  await sql`UPDATE crm_metas SET planeado = objetivo WHERE planeado IS NULL`;
  // «Avisar en 3 días» de una tarea quieta.
  await sql`ALTER TABLE crm_tareas ADD COLUMN IF NOT EXISTS avisar_desde TIMESTAMPTZ`;
  await sql`ALTER TABLE crm_tareas ADD COLUMN IF NOT EXISTS meta_id INT REFERENCES crm_metas(id)`;
  await sql`ALTER TABLE crm_tareas ADD COLUMN IF NOT EXISTS recordatorio BOOLEAN NOT NULL DEFAULT FALSE`;
  await sql`CREATE INDEX IF NOT EXISTS crm_tareas_meta ON crm_tareas (meta_id)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_tareas_recordatorio ON crm_tareas (meta_id) WHERE recordatorio AND estado = 'abierta'`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_notas (
      id SERIAL PRIMARY KEY,
      entidad TEXT NOT NULL,
      entidad_id TEXT NOT NULL,
      autor_id INT REFERENCES crm_usuarios(id),
      tipo TEXT NOT NULL DEFAULT 'nota' CHECK (tipo IN ('nota', 'brief', 'resumen_llamada')),
      cuerpo TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_notas_entidad ON crm_notas (entidad, entidad_id, created_at)`;

  await sql`
    CREATE TABLE IF NOT EXISTS crm_aprobaciones (
      id SERIAL PRIMARY KEY,
      solicitante_id INT NOT NULL REFERENCES crm_usuarios(id),
      tipo TEXT NOT NULL,
      payload JSONB NOT NULL,
      vista_previa TEXT NOT NULL,
      entidad TEXT,
      entidad_id TEXT,
      estado TEXT NOT NULL DEFAULT 'pendiente'
        CHECK (estado IN ('pendiente', 'aprobada', 'rechazada', 'ejecutada', 'fallida')),
      decidido_por INT REFERENCES crm_usuarios(id),
      decidido_at TIMESTAMPTZ,
      motivo TEXT,
      resultado JSONB,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  // Candados y marcas de tiempo de procesos (p. ej. el backfill, que corre como mucho una vez por minuto).
  await sql`
    CREATE TABLE IF NOT EXISTS crm_procesos (
      clave TEXT PRIMARY KEY,
      ultimo_at TIMESTAMPTZ,
      hasta TIMESTAMPTZ,
      resultado JSONB
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_aprobaciones_estado ON crm_aprobaciones (estado, created_at)`;

  // Contratos (1b). El texto y las firmas siguen en las tablas viejas
  // `contratos` y `contrato_firmantes`; aquí solo se une cada contrato con su
  // oportunidad, persona y empresa. Sin FK a `contratos`: esa tabla la crea su
  // propio módulo y puede no existir todavía cuando corre este esquema.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_contratos (
      contrato_id INT PRIMARY KEY,
      oportunidad_id INT REFERENCES crm_oportunidades(id),
      persona_id INT REFERENCES crm_personas(id),
      empresa_id INT REFERENCES crm_empresas(id),
      plantilla TEXT NOT NULL,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_contratos_oportunidad ON crm_contratos (oportunidad_id)`;
  await sql`CREATE INDEX IF NOT EXISTS crm_contratos_persona ON crm_contratos (persona_id)`;
  // Cada envío del enlace de firma por correo, salga o no.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_contrato_envios (
      id SERIAL PRIMARY KEY,
      contrato_id INT NOT NULL,
      firmante_id INT NOT NULL,
      correo TEXT NOT NULL,
      enviado_por INT REFERENCES crm_usuarios(id),
      ok BOOLEAN NOT NULL,
      at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_contrato_envios_contrato ON crm_contrato_envios (contrato_id, at)`;

  await finanzas();
  await proyectos();
  await acuerdos();
  await comisiones();
  await mensajes();
  await listasVenta();
  await flujos();
  await prospeccion();
  await medicionWeb();
  await bandeja();
}

/**
 * Finanzas y productos (1c). Convención de tasas en `crm_cobros` y
 * `crm_gastos`: `tasa_eur` = pesos por 1 EUR ese día y `tasa_cop` = pesos por
 * 1 unidad de la moneda del registro (1 si es COP). Así cualquier valor pasa
 * a COP (valor × tasa_cop) o a EUR (valor × tasa_cop / tasa_eur) sin volver
 * a pedir la tasa.
 */
async function finanzas() {
  await sql`
    CREATE TABLE IF NOT EXISTS crm_productos (
      id SERIAL PRIMARY KEY,
      nombre TEXT NOT NULL,
      descripcion TEXT,
      activo BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_productos_nombre ON crm_productos (lower(nombre))`;
  // El precio publicado. Cambiarlo cierra la vigencia del anterior: el historial no se pisa.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_precios (
      id SERIAL PRIMARY KEY,
      producto_id INT NOT NULL REFERENCES crm_productos(id),
      concepto TEXT NOT NULL CHECK (concepto IN ('arranque', 'mensualidad', 'persona_adicional')),
      valor NUMERIC(14,2) NOT NULL CHECK (valor >= 0),
      moneda TEXT NOT NULL CHECK (moneda IN ('COP', 'EUR', 'USD')),
      incluye TEXT,
      vigente_desde TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      vigente_hasta TIMESTAMPTZ,
      creado_por INT REFERENCES crm_usuarios(id)
    )`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_precios_vigente ON crm_precios (producto_id, concepto) WHERE vigente_hasta IS NULL`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_promos (
      id SERIAL PRIMARY KEY,
      codigo TEXT NOT NULL,
      descripcion TEXT NOT NULL,
      producto_id INT REFERENCES crm_productos(id),
      concepto TEXT NOT NULL CHECK (concepto IN ('arranque', 'mensualidad', 'persona_adicional')),
      porcentaje NUMERIC(5,2) CHECK (porcentaje > 0 AND porcentaje <= 100),
      valor NUMERIC(14,2) CHECK (valor > 0),
      vigente_desde TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      vigente_hasta TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT crm_promo_una_forma CHECK ((porcentaje IS NULL) <> (valor IS NULL))
    )`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_promos_codigo ON crm_promos (lower(codigo))`;

  // El precio pactado con el cliente, que puede no ser el publicado.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_suscripciones (
      id SERIAL PRIMARY KEY,
      empresa_id INT NOT NULL REFERENCES crm_empresas(id),
      persona_id INT REFERENCES crm_personas(id),
      producto_id INT NOT NULL REFERENCES crm_productos(id),
      oportunidad_id INT REFERENCES crm_oportunidades(id),
      contrato_id INT,
      valor_arranque NUMERIC(14,2),
      valor_mensual NUMERIC(14,2) NOT NULL CHECK (valor_mensual >= 0),
      moneda TEXT NOT NULL CHECK (moneda IN ('COP', 'EUR', 'USD')),
      personas INT,
      permanencia_hasta DATE,
      inicio DATE NOT NULL,
      estado TEXT NOT NULL DEFAULT 'activa' CHECK (estado IN ('activa', 'pausada', 'cancelada')),
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  // Ganar dos veces la misma oportunidad no crea dos suscripciones.
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_suscripciones_oportunidad ON crm_suscripciones (oportunidad_id) WHERE oportunidad_id IS NOT NULL`;
  await sql`CREATE INDEX IF NOT EXISTS crm_suscripciones_empresa ON crm_suscripciones (empresa_id, estado)`;

  await sql`
    CREATE TABLE IF NOT EXISTS crm_cobros (
      id SERIAL PRIMARY KEY,
      empresa_id INT NOT NULL REFERENCES crm_empresas(id),
      persona_id INT REFERENCES crm_personas(id),
      suscripcion_id INT REFERENCES crm_suscripciones(id),
      concepto TEXT NOT NULL CHECK (concepto IN ('arranque', 'cuota', 'mensualidad', 'otro')),
      descripcion TEXT,
      valor NUMERIC(14,2) NOT NULL CHECK (valor > 0),
      moneda TEXT NOT NULL CHECK (moneda IN ('COP', 'EUR', 'USD')),
      tasa_eur NUMERIC(14,4) NOT NULL CHECK (tasa_eur > 0),
      tasa_cop NUMERIC(14,4) NOT NULL CHECK (tasa_cop > 0),
      vence_at DATE NOT NULL,
      pagado_at TIMESTAMPTZ,
      metodo TEXT NOT NULL CHECK (metodo IN ('stripe', 'transferencia', 'efectivo')),
      payment_link_id TEXT UNIQUE,
      estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'pagado', 'anulado')),
      motivo_anulacion TEXT,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT crm_cobro_pagado CHECK ((estado = 'pagado') = (pagado_at IS NOT NULL)),
      CONSTRAINT crm_cobro_stripe CHECK (metodo <> 'stripe' OR moneda <> 'COP')
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_cobros_estado ON crm_cobros (estado, vence_at)`;
  await sql`CREATE INDEX IF NOT EXISTS crm_cobros_empresa ON crm_cobros (empresa_id)`;

  await sql`
    CREATE TABLE IF NOT EXISTS crm_gastos (
      id SERIAL PRIMARY KEY,
      fecha DATE NOT NULL,
      proveedor TEXT NOT NULL,
      concepto TEXT NOT NULL,
      valor NUMERIC(14,2) NOT NULL CHECK (valor > 0),
      moneda TEXT NOT NULL CHECK (moneda IN ('COP', 'EUR', 'USD')),
      tasa_eur NUMERIC(14,4) NOT NULL CHECK (tasa_eur > 0),
      tasa_cop NUMERIC(14,4) NOT NULL CHECK (tasa_cop > 0),
      empresa_id INT REFERENCES crm_empresas(id),
      recurrente BOOLEAN NOT NULL DEFAULT FALSE,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_gastos_fecha ON crm_gastos (fecha)`;

  // Finanzas completas (7-dic-2026), con lo de SeiriLegal y ServiNomic: lo que
  // se repite se define una vez (fijo o suscripción, mensual o anual, con fin
  // opcional) y se apunta solo como gasto de su mes; un periodo apuntado no se
  // duplica (UNIQUE recurrente + periodo) y «omitir» un mes lo deja `saltado`
  // para que no vuelva a aparecer. Los saltados no suman en ningún total.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_gastos_recurrentes (
      id SERIAL PRIMARY KEY,
      clase TEXT NOT NULL CHECK (clase IN ('fijo', 'suscripcion')),
      proveedor TEXT NOT NULL,
      concepto TEXT NOT NULL,
      categoria TEXT NOT NULL,
      valor NUMERIC(14,2) NOT NULL CHECK (valor > 0),
      moneda TEXT NOT NULL CHECK (moneda IN ('COP', 'EUR', 'USD')),
      frecuencia TEXT NOT NULL CHECK (frecuencia IN ('mensual', 'anual')),
      dia INT NOT NULL CHECK (dia BETWEEN 1 AND 31),
      mes INT CHECK (mes BETWEEN 1 AND 12),
      inicio DATE NOT NULL,
      fin DATE,
      metodo TEXT CHECK (metodo IN ('tarjeta', 'transferencia', 'debito', 'efectivo')),
      empresa_id INT REFERENCES crm_empresas(id),
      activo BOOLEAN NOT NULL DEFAULT TRUE,
      notas TEXT,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT crm_recurrente_anual CHECK ((frecuencia = 'anual') = (mes IS NOT NULL)),
      CONSTRAINT crm_recurrente_fin CHECK (fin IS NULL OR fin >= inicio)
    )`;
  await sql`ALTER TABLE crm_gastos ADD COLUMN IF NOT EXISTS tipo TEXT NOT NULL DEFAULT 'variable'`;
  await sql`ALTER TABLE crm_gastos ADD COLUMN IF NOT EXISTS categoria TEXT`;
  await sql`ALTER TABLE crm_gastos ADD COLUMN IF NOT EXISTS metodo TEXT`;
  await sql`ALTER TABLE crm_gastos ADD COLUMN IF NOT EXISTS notas TEXT`;
  await sql`ALTER TABLE crm_gastos ADD COLUMN IF NOT EXISTS recurrente_id INT REFERENCES crm_gastos_recurrentes(id)`;
  await sql`ALTER TABLE crm_gastos ADD COLUMN IF NOT EXISTS periodo TEXT`;
  await sql`ALTER TABLE crm_gastos ADD COLUMN IF NOT EXISTS estado TEXT NOT NULL DEFAULT 'apuntado'`;
  await sql`ALTER TABLE crm_gastos ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ`;
  // Los CHECK van aparte: ADD COLUMN IF NOT EXISTS no admite «ADD CONSTRAINT IF NOT EXISTS».
  await sql`
    DO $$ BEGIN
      ALTER TABLE crm_gastos ADD CONSTRAINT crm_gasto_tipo CHECK (tipo IN ('fijo', 'variable'));
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`;
  await sql`
    DO $$ BEGIN
      ALTER TABLE crm_gastos ADD CONSTRAINT crm_gasto_estado CHECK (estado IN ('apuntado', 'saltado'));
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`;
  await sql`
    DO $$ BEGIN
      ALTER TABLE crm_gastos ADD CONSTRAINT crm_gasto_metodo CHECK (metodo IS NULL OR metodo IN ('tarjeta', 'transferencia', 'debito', 'efectivo'));
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_gastos_periodo ON crm_gastos (recurrente_id, periodo) WHERE recurrente_id IS NOT NULL`;
  // Lo marcado «recurrente» antes de existir el tipo era un gasto fijo.
  await sql`UPDATE crm_gastos SET tipo = 'fijo' WHERE recurrente AND tipo = 'variable' AND recurrente_id IS NULL AND updated_at IS NULL`;

  // Ingresos que no son un cobro a un cliente (desarrollo a medida, consultoría, contenido…).
  await sql`
    CREATE TABLE IF NOT EXISTS crm_ingresos (
      id SERIAL PRIMARY KEY,
      fecha DATE NOT NULL,
      fuente TEXT NOT NULL,
      concepto TEXT NOT NULL,
      categoria TEXT NOT NULL,
      valor NUMERIC(14,2) NOT NULL CHECK (valor > 0),
      moneda TEXT NOT NULL CHECK (moneda IN ('COP', 'EUR', 'USD')),
      tasa_eur NUMERIC(14,4) NOT NULL CHECK (tasa_eur > 0),
      tasa_cop NUMERIC(14,4) NOT NULL CHECK (tasa_cop > 0),
      metodo TEXT CHECK (metodo IN ('transferencia', 'efectivo', 'tarjeta', 'plataforma')),
      empresa_id INT REFERENCES crm_empresas(id),
      notas TEXT,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_ingresos_fecha ON crm_ingresos (fecha)`;

  // Caché de tasas por día: pesos por 1 unidad de `moneda`.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_tasas (
      dia DATE NOT NULL,
      moneda TEXT NOT NULL CHECK (moneda IN ('EUR', 'USD')),
      cop NUMERIC(14,4) NOT NULL CHECK (cop > 0),
      fuente TEXT NOT NULL,
      at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (dia, moneda)
    )`;

  // Catálogo inicial (spec §4): los precios publicados de ServiNomic y la promo de captura.
  // Solo se siembra lo que falta; lo que Victor o Karen cambien después no se pisa.
  const { rows } = await sql<{ id: number }>`
    INSERT INTO crm_productos (nombre, descripcion)
    VALUES ('ServiNomic', 'Sistema de operación para empresas de servicios: nómina, operación, clientes, pagos y sedes')
    ON CONFLICT (lower(nombre)) DO UPDATE SET nombre = crm_productos.nombre
    RETURNING id`;
  const p = rows[0].id;
  await sql`
    INSERT INTO crm_precios (producto_id, concepto, valor, moneda, incluye)
    SELECT ${p}, c.concepto, c.valor, 'COP', c.incluye
    FROM (VALUES ('arranque', 2500000, 'Pago único'), ('mensualidad', 250000, 'Hasta 10 personas'), ('persona_adicional', 15000, 'Por persona al mes'))
      AS c(concepto, valor, incluye)
    WHERE NOT EXISTS (SELECT 1 FROM crm_precios x WHERE x.producto_id = ${p} AND x.concepto = c.concepto)`;
  await sql`
    INSERT INTO crm_promos (codigo, descripcion, producto_id, concepto, porcentaje)
    VALUES ('captura', '15 % de descuento en el arranque de ServiNomic', ${p}, 'arranque', 15)
    ON CONFLICT (lower(codigo)) DO NOTHING`;
}

/**
 * Clientes ganados (fase 2): el proyecto enlaza la oportunidad, la suscripción,
 * el arranque (tabla `arranques`, sin FK porque es del panel viejo), la
 * instancia desplegada y quién responde por él. `crm_incidencias` guarda
 * soporte, fallos y deploys; un deploy nace resuelto porque es un registro.
 */
async function proyectos() {
  await sql`
    CREATE TABLE IF NOT EXISTS crm_proyectos (
      id SERIAL PRIMARY KEY,
      nombre TEXT NOT NULL,
      empresa_id INT REFERENCES crm_empresas(id),
      persona_id INT REFERENCES crm_personas(id),
      oportunidad_id INT REFERENCES crm_oportunidades(id),
      producto_id INT REFERENCES crm_productos(id),
      suscripcion_id INT REFERENCES crm_suscripciones(id),
      arranque_id INT,
      responsable_id INT REFERENCES crm_usuarios(id),
      estado TEXT NOT NULL DEFAULT 'arranque' CHECK (estado IN ('arranque', 'activo', 'pausado', 'cerrado')),
      instancia_url TEXT,
      notas TEXT,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  // Ganar dos veces no crea dos proyectos, y un arranque pertenece a un solo proyecto.
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_proyectos_oportunidad ON crm_proyectos (oportunidad_id) WHERE oportunidad_id IS NOT NULL`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_proyectos_arranque ON crm_proyectos (arranque_id) WHERE arranque_id IS NOT NULL`;
  await sql`CREATE INDEX IF NOT EXISTS crm_proyectos_estado ON crm_proyectos (estado, updated_at)`;
  // Cuándo cambió el estado, para contar días en cada etapa del cliente (updated_at
  // se mueve con cada incidencia). Los de antes cuentan desde que se crearon.
  await sql`ALTER TABLE crm_proyectos ADD COLUMN IF NOT EXISTS estado_at TIMESTAMPTZ`;
  await sql`ALTER TABLE crm_proyectos ALTER COLUMN estado_at SET DEFAULT NOW()`;
  await sql`UPDATE crm_proyectos SET estado_at = created_at WHERE estado_at IS NULL`;

  // Uso diario que reporta cada instalación (6-dic-2026): de aquí salen «entregado
  // sin uso», «activo» y «en riesgo». Un día se reporta una vez; repetirlo lo corrige.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_uso_diario (
      proyecto_id INT NOT NULL REFERENCES crm_proyectos(id),
      dia DATE NOT NULL,
      sesiones INT NOT NULL CHECK (sesiones >= 0),
      usuarios INT CHECK (usuarios >= 0),
      registros INT CHECK (registros >= 0),
      reportado_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (proyecto_id, dia)
    )`;

  await sql`
    CREATE TABLE IF NOT EXISTS crm_incidencias (
      id SERIAL PRIMARY KEY,
      proyecto_id INT NOT NULL REFERENCES crm_proyectos(id),
      tipo TEXT NOT NULL DEFAULT 'incidencia' CHECK (tipo IN ('incidencia', 'soporte', 'deploy')),
      titulo TEXT NOT NULL,
      detalle TEXT,
      severidad TEXT NOT NULL DEFAULT 'media' CHECK (severidad IN ('baja', 'media', 'alta')),
      estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'resuelta')),
      asignada_a INT REFERENCES crm_usuarios(id),
      abierta_por INT REFERENCES crm_usuarios(id),
      resuelta_at TIMESTAMPTZ,
      resolucion TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT crm_incidencia_resuelta CHECK ((estado = 'resuelta') = (resuelta_at IS NOT NULL))
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_incidencias_proyecto ON crm_incidencias (proyecto_id, estado, created_at)`;
}

/**
 * Acuerdos de pago (7-dic-2026): un cliente que necesita más tiempo firma en
 * línea un plan nuevo para unas cuotas pendientes. Solo firma el cliente; el
 * plan puede llevar recargo; sin firma caduca a los 7 días.
 *
 * - Mientras espera firma, cada cuota queda «apartada» (`acuerdo_pendiente_id`):
 *   una cuota no puede estar en dos acuerdos y el agente no la recuerda.
 * - Al firmar, en UNA sentencia (acuerdos.ts): las cuotas viejas quedan
 *   anuladas con el motivo «reprogramada» y nacen las nuevas con
 *   `acuerdo_id` + `acuerdo_cuota` (únicos: aplicar dos veces no duplica).
 */
async function acuerdos() {
  await sql`
    CREATE TABLE IF NOT EXISTS crm_acuerdos (
      id SERIAL PRIMARY KEY,
      empresa_id INT NOT NULL REFERENCES crm_empresas(id),
      persona_id INT REFERENCES crm_personas(id),
      contrato_id INT,
      estado TEXT NOT NULL DEFAULT 'esperando' CHECK (estado IN ('esperando', 'firmado', 'vencido', 'cancelado')),
      motivo TEXT NOT NULL,
      moneda TEXT NOT NULL CHECK (moneda IN ('COP', 'EUR', 'USD')),
      total_original NUMERIC(14,2) NOT NULL CHECK (total_original > 0),
      recargo NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (recargo >= 0),
      recargo_pct NUMERIC(6,2) CHECK (recargo_pct >= 0 AND recargo_pct <= 100),
      total NUMERIC(14,2) NOT NULL CHECK (total > 0),
      plan JSONB NOT NULL,
      metodo TEXT NOT NULL CHECK (metodo IN ('stripe', 'transferencia', 'efectivo')),
      vence_firma DATE NOT NULL,
      firmado_at TIMESTAMPTZ,
      aplicado_at TIMESTAMPTZ,
      cierre_motivo TEXT,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT crm_acuerdo_total CHECK (total = total_original + recargo),
      CONSTRAINT crm_acuerdo_aplicado CHECK ((estado = 'firmado') = (aplicado_at IS NOT NULL))
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_acuerdos_estado ON crm_acuerdos (estado, vence_firma)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_acuerdos_contrato ON crm_acuerdos (contrato_id) WHERE contrato_id IS NOT NULL`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_acuerdo_cobros (
      acuerdo_id INT NOT NULL REFERENCES crm_acuerdos(id),
      cobro_id INT NOT NULL REFERENCES crm_cobros(id),
      PRIMARY KEY (acuerdo_id, cobro_id)
    )`;
  await sql`ALTER TABLE crm_cobros ADD COLUMN IF NOT EXISTS acuerdo_pendiente_id INT REFERENCES crm_acuerdos(id)`;
  await sql`ALTER TABLE crm_cobros ADD COLUMN IF NOT EXISTS acuerdo_id INT REFERENCES crm_acuerdos(id)`;
  await sql`ALTER TABLE crm_cobros ADD COLUMN IF NOT EXISTS acuerdo_cuota INT`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_cobros_acuerdo_cuota ON crm_cobros (acuerdo_id, acuerdo_cuota) WHERE acuerdo_id IS NOT NULL`;
}

/**
 * Perfil vendedor (7-dic-2026, docs/crm/spec-vendedor.md §2.1 y §5.1).
 *
 * - Descuento: el vendedor cotiza con el precio de lista del arranque y un
 *   descuento que él activa (tope 20 %, promo incluida). Se guarda el % y el
 *   motivo en la oportunidad; el valor ya descontado queda en `valor_arranque`.
 * - Reglas de comisión: solo el dueño las crea; nunca se editan, se crea una
 *   nueva con su fecha de vigencia. `vendedor_id` NULL = la general.
 * - Comisión: una por oportunidad ganada de un vendedor, con la regla y la
 *   tasa congeladas al ganar. pactada → por_pagar (entró el primer pago de
 *   la venta) → pagada (crea el gasto «Comisiones de venta», enlazado por
 *   `crm_gastos.comision_id`, único) o anulada.
 */
async function comisiones() {
  await sql`ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS descuento_pct NUMERIC(5,2)`;
  await sql`ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS descuento_motivo TEXT`;
  await sql`ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS precio_lista_arranque NUMERIC(14,2)`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_comision_reglas (
      id SERIAL PRIMARY KEY,
      vendedor_id INT REFERENCES crm_usuarios(id),
      pct_arranque NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (pct_arranque >= 0 AND pct_arranque <= 100),
      pct_mensual NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (pct_mensual >= 0 AND pct_mensual <= 100),
      fijo_mensual_cop NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (fijo_mensual_cop >= 0),
      meses_mensual INT NOT NULL DEFAULT 0 CHECK (meses_mensual BETWEEN 0 AND 36),
      vigente_desde DATE NOT NULL,
      notas TEXT,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_comision_reglas_vigencia ON crm_comision_reglas (vendedor_id, vigente_desde)`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_comisiones (
      id SERIAL PRIMARY KEY,
      vendedor_id INT NOT NULL REFERENCES crm_usuarios(id),
      oportunidad_id INT NOT NULL REFERENCES crm_oportunidades(id),
      empresa_id INT REFERENCES crm_empresas(id),
      moneda TEXT NOT NULL CHECK (moneda IN ('COP', 'EUR', 'USD')),
      valor_arranque NUMERIC(14,2) NOT NULL DEFAULT 0,
      valor_mensual NUMERIC(14,2) NOT NULL DEFAULT 0,
      tasa_cop NUMERIC(14,4) NOT NULL CHECK (tasa_cop > 0),
      base_arranque_cop NUMERIC(14,2) NOT NULL DEFAULT 0,
      base_mensual_cop NUMERIC(14,2) NOT NULL DEFAULT 0,
      regla_id INT REFERENCES crm_comision_reglas(id),
      regla JSONB NOT NULL,
      valor_cop NUMERIC(14,2) NOT NULL CHECK (valor_cop >= 0),
      estado TEXT NOT NULL DEFAULT 'pactada' CHECK (estado IN ('pactada', 'por_pagar', 'pagada', 'anulada')),
      cobro_id INT REFERENCES crm_cobros(id),
      por_pagar_at TIMESTAMPTZ,
      pagada_at TIMESTAMPTZ,
      anulada_motivo TEXT,
      pactada_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT crm_comision_liberada CHECK ((estado IN ('por_pagar', 'pagada')) = (cobro_id IS NOT NULL AND por_pagar_at IS NOT NULL)),
      CONSTRAINT crm_comision_pagada CHECK ((estado = 'pagada') = (pagada_at IS NOT NULL)),
      CONSTRAINT crm_comision_anulada CHECK ((estado = 'anulada') = (anulada_motivo IS NOT NULL))
    )`;
  // Una por venta: ganar dos veces (o el cron y el webhook a la vez) no duplica.
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_comisiones_oportunidad ON crm_comisiones (oportunidad_id)`;
  await sql`CREATE INDEX IF NOT EXISTS crm_comisiones_vendedor ON crm_comisiones (vendedor_id, estado)`;
  await sql`ALTER TABLE crm_gastos ADD COLUMN IF NOT EXISTS comision_id INT REFERENCES crm_comisiones(id)`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_gastos_comision ON crm_gastos (comision_id) WHERE comision_id IS NOT NULL`;

  // Tramos por número de venta y premio de las mensualidades (28-dic-2026, spec-ventas-agentico §1.5).
  await sql`ALTER TABLE crm_comision_reglas ADD COLUMN IF NOT EXISTS tramos JSONB`;
  await sql`ALTER TABLE crm_comision_reglas ADD COLUMN IF NOT EXISTS meta_cop NUMERIC(14,2) CHECK (meta_cop > 0)`;
  await sql`ALTER TABLE crm_comision_reglas ADD COLUMN IF NOT EXISTS pct_premio NUMERIC(5,2) CHECK (pct_premio > 0 AND pct_premio <= 100)`;
  await sql`ALTER TABLE crm_comisiones ADD COLUMN IF NOT EXISTS numero INT CHECK (numero > 0)`;
  await sql`
    UPDATE crm_comisiones k SET numero = x.n
    FROM (SELECT id, row_number() OVER (PARTITION BY vendedor_id ORDER BY pactada_at, id) AS n FROM crm_comisiones WHERE estado <> 'anulada') x
    WHERE k.id = x.id AND k.numero IS NULL`;
  // El número de venta decide el %: dos cierres a la vez no pueden compartirlo.
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_comisiones_numero ON crm_comisiones (vendedor_id, numero) WHERE estado <> 'anulada'`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_comision_metas (
      vendedor_id INT PRIMARY KEY REFERENCES crm_usuarios(id),
      meta_cop NUMERIC(14,2) NOT NULL CHECK (meta_cop > 0),
      pct NUMERIC(5,2) NOT NULL CHECK (pct > 0 AND pct <= 100),
      cobro_id INT NOT NULL REFERENCES crm_cobros(id),
      alcanzada_at TIMESTAMPTZ NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_comision_premios (
      id SERIAL PRIMARY KEY,
      vendedor_id INT NOT NULL REFERENCES crm_usuarios(id),
      cobro_id INT NOT NULL UNIQUE REFERENCES crm_cobros(id),
      empresa_id INT REFERENCES crm_empresas(id),
      base_cop NUMERIC(14,2) NOT NULL,
      pct NUMERIC(5,2) NOT NULL,
      valor_cop NUMERIC(14,2) NOT NULL CHECK (valor_cop >= 0),
      estado TEXT NOT NULL DEFAULT 'por_pagar' CHECK (estado IN ('por_pagar', 'pagada', 'no_aplica')),
      gasto_id INT REFERENCES crm_gastos(id),
      pagada_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      CONSTRAINT crm_premio_pagado CHECK ((estado = 'pagada') = (pagada_at IS NOT NULL AND gasto_id IS NOT NULL))
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_comision_premios_vendedor ON crm_comision_premios (vendedor_id, estado)`;
  // De qué vendedor es cada pago: el de la venta que originó la suscripción. Sin
  // ese enlace, el de la última venta a esa empresa; pero las mensualidades que
  // ya existían antes de esa venta no son suyas.
  await sql`
    CREATE OR REPLACE VIEW crm_cobros_vendedor AS
    SELECT DISTINCT ON (c.id) c.id AS cobro_id, k.vendedor_id, c.empresa_id, c.concepto, c.pagado_at, c.valor * c.tasa_cop AS cop
    FROM crm_cobros c
    LEFT JOIN crm_suscripciones s ON s.id = c.suscripcion_id
    JOIN crm_comisiones k ON k.estado <> 'anulada'
    JOIN crm_oportunidades o ON o.id = k.oportunidad_id
    LEFT JOIN crm_personas p ON p.id = o.persona_id
    WHERE c.estado = 'pagado' AND (
      s.oportunidad_id = o.id
      OR (s.oportunidad_id IS NULL AND c.empresa_id = COALESCE(o.empresa_id, p.empresa_id) AND c.created_at >= o.created_at
        AND (c.concepto IN ('arranque', 'cuota')
          OR NOT EXISTS (SELECT 1 FROM crm_suscripciones v WHERE v.empresa_id = c.empresa_id AND v.created_at < o.created_at)))
    )
    ORDER BY c.id, o.created_at DESC, o.id DESC`;
  // La vista respeta los permisos de quien la consulta (Postgres 15 en adelante).
  await sql`DO $$ BEGIN
    IF current_setting('server_version_num')::int >= 150000 THEN
      ALTER VIEW crm_cobros_vendedor SET (security_invoker = true);
    END IF;
  END $$`;
}

/**
 * Mensajes con personas (8-dic-2026, spec-vendedor §4 y §5): un correo (y más
 * adelante un WhatsApp) por fila, saliente o entrante, agrupados por `hilo`.
 * El hilo va en el Reply-To (`r+<hilo>@<dominio de respuestas>`), así la
 * respuesta vuelve a la ficha. Un entrante es idempotente por `proveedor_id`
 * (Resend reintenta el webhook).
 *
 * Bajas en la persona: `baja_comercial_at` (ventas, novedades, blog),
 * `baja_servicio_at` (avisos de uso a clientes) y `baja_whatsapp_at`. Con baja,
 * la API no envía por ese canal ni tipo, a nadie y sin excepción.
 */
async function mensajes() {
  await sql`ALTER TABLE crm_personas ADD COLUMN IF NOT EXISTS baja_comercial_at TIMESTAMPTZ`;
  await sql`ALTER TABLE crm_personas ADD COLUMN IF NOT EXISTS baja_servicio_at TIMESTAMPTZ`;
  await sql`ALTER TABLE crm_personas ADD COLUMN IF NOT EXISTS baja_whatsapp_at TIMESTAMPTZ`;
  await sql`ALTER TABLE crm_personas ADD COLUMN IF NOT EXISTS baja_origen TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_plantillas (
      id SERIAL PRIMARY KEY,
      clave TEXT UNIQUE,
      canal TEXT NOT NULL CHECK (canal IN ('correo', 'whatsapp')),
      categoria TEXT NOT NULL DEFAULT 'comercial' CHECK (categoria IN ('comercial', 'servicio')),
      nombre TEXT NOT NULL,
      etapa TEXT,
      asunto TEXT,
      cuerpo TEXT NOT NULL,
      activa BOOLEAN NOT NULL DEFAULT TRUE,
      creado_por INT REFERENCES crm_usuarios(id),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_mensajes (
      id BIGSERIAL PRIMARY KEY,
      canal TEXT NOT NULL CHECK (canal IN ('correo', 'whatsapp')),
      sentido TEXT NOT NULL CHECK (sentido IN ('saliente', 'entrante')),
      categoria TEXT NOT NULL DEFAULT 'comercial' CHECK (categoria IN ('comercial', 'servicio')),
      persona_id INT NOT NULL REFERENCES crm_personas(id),
      oportunidad_id INT REFERENCES crm_oportunidades(id),
      autor_id INT REFERENCES crm_usuarios(id),
      hilo TEXT NOT NULL,
      de TEXT,
      para TEXT,
      asunto TEXT,
      cuerpo TEXT NOT NULL,
      plantilla_id INT REFERENCES crm_plantillas(id),
      estado TEXT NOT NULL CHECK (estado IN ('enviando', 'enviado', 'fallo', 'recibido')),
      error TEXT,
      proveedor_id TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_mensajes_proveedor ON crm_mensajes (canal, proveedor_id) WHERE proveedor_id IS NOT NULL`;
  await sql`CREATE INDEX IF NOT EXISTS crm_mensajes_persona ON crm_mensajes (persona_id, created_at)`;
  await sql`CREATE INDEX IF NOT EXISTS crm_mensajes_hilo ON crm_mensajes (hilo)`;
}

/**
 * Listas cerradas de Ventas (8-dic-2026, spec-vendedor §5): origen y motivo
 * de pérdida. Lo de antes se lleva a la lista una vez (el texto libre del
 * origen queda en `origen_detalle`; el de la pérdida sigue en
 * `motivo_perdida`) y después la base exige la lista.
 */
async function listasVenta() {
  await sql`ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS origen_detalle TEXT`;
  await sql`ALTER TABLE crm_oportunidades ADD COLUMN IF NOT EXISTS motivo_perdida_clave TEXT`;
  const origenes = Object.keys(ORIGENES);
  const viejos = await sql<{ id: number; origen: string }>`
    SELECT id, origen FROM crm_oportunidades WHERE origen IS NOT NULL AND NOT (origen = ANY(${origenes}::text[]))`;
  for (const o of viejos.rows) {
    await sql`UPDATE crm_oportunidades SET origen = ${normalizarOrigen(o.origen)}, origen_detalle = COALESCE(origen_detalle, ${o.origen})
      WHERE id = ${o.id} AND origen = ${o.origen}`;
  }
  const perdidas = await sql<{ id: number; motivo_perdida: string | null }>`
    SELECT id, motivo_perdida FROM crm_oportunidades WHERE etapa = 'perdido' AND motivo_perdida_clave IS NULL`;
  for (const o of perdidas.rows) {
    await sql`UPDATE crm_oportunidades SET motivo_perdida_clave = ${adivinarMotivoPerdida(o.motivo_perdida)}
      WHERE id = ${o.id} AND motivo_perdida_clave IS NULL`;
  }
  await sql`
    DO $$ BEGIN
      ALTER TABLE crm_oportunidades ADD CONSTRAINT crm_oportunidad_origen
        CHECK (origen IS NULL OR origen IN ('instagram', 'web', 'whatsapp', 'correo', 'referido', 'prospeccion', 'evento', 'otro'));
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`;
  await sql`
    DO $$ BEGIN
      ALTER TABLE crm_oportunidades ADD CONSTRAINT crm_oportunidad_motivo_clave CHECK (
        (etapa <> 'perdido' OR motivo_perdida_clave IS NOT NULL) AND (motivo_perdida_clave IS NULL OR motivo_perdida_clave IN
          ('precio', 'ya_tiene', 'competencia', 'no_es_momento', 'sin_respuesta', 'no_califica', 'otro')));
    EXCEPTION WHEN duplicate_object THEN NULL; END $$`;
  await sql`CREATE INDEX IF NOT EXISTS crm_mensajes_autor ON crm_mensajes (autor_id, created_at)`;
}

/**
 * Flujos de los agentes (spec-vendedor §7, ola 4 del 8-dic-2026): Victor aprueba
 * una vez el texto, a quién y cada cuánto; después el agente envía solo dentro
 * de eso. Editar el texto sube la versión y deja el flujo sin aprobar.
 */
async function flujos() {
  await sql`ALTER TABLE crm_personas ADD COLUMN IF NOT EXISTS acepta_novedades_at TIMESTAMPTZ`;
  await sql`ALTER TABLE crm_mensajes ADD COLUMN IF NOT EXISTS flujo TEXT`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_flujos (
      tipo TEXT PRIMARY KEY CHECK (tipo IN ('seguimiento', 'adopcion', 'novedades', 'blog')),
      activo BOOLEAN NOT NULL DEFAULT FALSE,
      asunto TEXT NOT NULL,
      cuerpo TEXT NOT NULL,
      dias INT NOT NULL DEFAULT 7 CHECK (dias BETWEEN 1 AND 90),
      version INT NOT NULL DEFAULT 1,
      aprobado_version INT,
      aprobado_por INT REFERENCES crm_usuarios(id),
      aprobado_at TIMESTAMPTZ,
      updated_by INT REFERENCES crm_usuarios(id),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  // Lo que cada flujo ya hizo con cada persona: evita repetir y sostiene el tope semanal.
  // La fila se reserva ANTES de enviar; si el envío falla se borra.
  await sql`
    CREATE TABLE IF NOT EXISTS crm_flujo_envios (
      id BIGSERIAL PRIMARY KEY,
      flujo TEXT NOT NULL,
      persona_id INT NOT NULL REFERENCES crm_personas(id),
      clave TEXT NOT NULL,
      serie TEXT,
      mensaje_id BIGINT REFERENCES crm_mensajes(id),
      tarea_id INT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      UNIQUE (flujo, persona_id, clave)
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_flujo_envios_persona ON crm_flujo_envios (persona_id, created_at)`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_borradores (
      id SERIAL PRIMARY KEY,
      flujo TEXT NOT NULL,
      persona_id INT NOT NULL REFERENCES crm_personas(id),
      oportunidad_id INT REFERENCES crm_oportunidades(id),
      asunto TEXT NOT NULL,
      cuerpo TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'enviado', 'descartado')),
      mensaje_id BIGINT REFERENCES crm_mensajes(id),
      decidido_por INT REFERENCES crm_usuarios(id),
      decidido_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  await sql`CREATE UNIQUE INDEX IF NOT EXISTS crm_borradores_pendiente ON crm_borradores (oportunidad_id) WHERE estado = 'pendiente'`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_novedades (
      id SERIAL PRIMARY KEY,
      producto_id INT REFERENCES crm_productos(id),
      titulo TEXT NOT NULL,
      cuerpo TEXT NOT NULL,
      estado TEXT NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador', 'aprobada', 'descartada')),
      creado_por INT REFERENCES crm_usuarios(id),
      aprobado_por INT REFERENCES crm_usuarios(id),
      aprobado_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
  for (const [tipo, asunto, cuerpo] of TEXTOS_FLUJO) {
    await sql`INSERT INTO crm_flujos (tipo, asunto, cuerpo) VALUES (${tipo}, ${asunto}, ${cuerpo}) ON CONFLICT (tipo) DO NOTHING`;
  }
}
