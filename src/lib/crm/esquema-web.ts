import { sql } from "@/lib/db";

/**
 * Medición de la web (28-dic-2026). `asegurarEsquema` la corre al final.
 * - `crm_web_paginas`: una fila por página vista. `visita` es la huella del día
 *   (ver web/registro.ts); no hay IP ni nada que identifique a la persona.
 * - `crm_web_sal`: el ingrediente secreto de la huella. Solo vive el de hoy: al
 *   borrarlo, nadie puede volver a unir una visita con su IP.
 * - `crm_web_google`, `crm_web_ia` y `crm_web_informes` van por semana; la
 *   semana es su lunes.
 */
export async function medicionWeb() {
  await sql`CREATE TABLE IF NOT EXISTS crm_web_sal (dia DATE PRIMARY KEY, sal TEXT NOT NULL)`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_web_paginas (
      id UUID PRIMARY KEY,
      visita TEXT NOT NULL,
      ruta TEXT NOT NULL,
      idioma TEXT,
      dispositivo TEXT NOT NULL,
      pais TEXT,
      fuente TEXT NOT NULL,
      detalle TEXT,
      inicio TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      segundos INT NOT NULL DEFAULT 0,
      scroll REAL NOT NULL DEFAULT 0,
      secciones JSONB NOT NULL DEFAULT '{}',
      ultima TEXT,
      reservar TEXT,
      reserva BOOLEAN NOT NULL DEFAULT FALSE,
      malos JSONB NOT NULL DEFAULT '[]'
    )`;
  await sql`CREATE INDEX IF NOT EXISTS crm_web_paginas_inicio ON crm_web_paginas (inicio)`;
  await sql`CREATE INDEX IF NOT EXISTS crm_web_paginas_visita ON crm_web_paginas (visita)`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_web_google (
      semana DATE NOT NULL,
      consulta TEXT NOT NULL,
      pagina TEXT NOT NULL,
      clics INT NOT NULL,
      impresiones INT NOT NULL,
      posicion REAL NOT NULL,
      PRIMARY KEY (semana, consulta, pagina)
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_web_ia (
      semana DATE NOT NULL,
      motor TEXT NOT NULL CHECK (motor IN ('google','chatgpt')),
      pregunta TEXT NOT NULL,
      aparece BOOLEAN NOT NULL,
      citados JSONB NOT NULL DEFAULT '[]',
      PRIMARY KEY (semana, motor, pregunta)
    )`;
  await sql`
    CREATE TABLE IF NOT EXISTS crm_web_informes (
      semana DATE PRIMARY KEY,
      visitas INT NOT NULL,
      antes INT NOT NULL,
      alcanza BOOLEAN NOT NULL,
      hallazgos JSONB NOT NULL DEFAULT '[]',
      avisos JSONB NOT NULL DEFAULT '[]',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;
}
