import { sql as sqlNeon } from "@vercel/postgres";
import postgres from "postgres";

/**
 * La conexión a la base. Todo el sitio consulta por aquí con la etiqueta
 * `sql\`...\``, que devuelve `{ rows, rowCount }`.
 *
 * Con `SUPABASE_DB_URL` (Supabase, por el pooler en modo transacción, puerto
 * 6543) se usa el driver `postgres`; sin ella, la base de Neon de siempre.
 * Neon cobra por horas de cómputo y el agente de Instagram la despierta cada
 * minuto: en octubre de 2026 agotó la cuota gratis el día 19. Supabase no
 * cuenta horas de cómputo.
 *
 * `prepare: false` porque el pooler en modo transacción no admite sentencias
 * preparadas. `undefined` se pasa como NULL, igual que hacía el driver de
 * Neon.
 */
type Resultado<T> = { rows: T[]; rowCount: number };

/**
 * El código guarda JSON ya convertido a texto (`JSON.stringify`), como pedía
 * el driver de Neon. El de `postgres` lo volvería a convertir y la columna
 * quedaría con una cadena en vez del objeto: un texto ya serializado se pasa
 * tal cual.
 */
const JSON_TAL_CUAL = (oid: number) => ({
  to: oid,
  from: [oid],
  serialize: (x: unknown) => (typeof x === "string" ? x : JSON.stringify(x)),
  parse: (x: string) => JSON.parse(x),
});

/**
 * Pooler en modo SESIÓN (5432), no transacción (6543). El driver `postgres`
 * manda cada consulta con parámetros en dos tiempos (Parse+Describe+Flush, y
 * después Bind+Execute+Sync); en modo transacción el pooler a veces no
 * devuelve la respuesta del primer tiempo y la consulta queda colgada con la
 * transacción abierta, bloqueando a las demás (16-dic-2026, el CRM caído la
 * tarde entera). En modo sesión la conexión va directa y eso no pasa. El modo
 * sesión admite pocas conexiones a la vez (el «pool size» del pooler): por
 * eso 1 por instancia y se suelta a los 5 s sin uso.
 */
const urlSesion = (url: string) => url.replace(/\.pooler\.supabase\.com:6543\//, ".pooler.supabase.com:5432/");

let cliente: ReturnType<typeof postgres> | null = null;
function supabase() {
  cliente ??= postgres(urlSesion(process.env.SUPABASE_DB_URL!), {
    prepare: false,
    // Las pruebas contra PGlite local usan 1: su socket se desincroniza con conexiones en paralelo.
    max: Number(process.env.DB_MAX_CONEXIONES) || 1,
    idle_timeout: 5,
    connect_timeout: 15,
    onnotice: () => {}, // los CREATE … IF NOT EXISTS avisan en cada arranque
    types: { json: JSON_TAL_CUAL(114), jsonb: JSON_TAL_CUAL(3802) },
  });
  return cliente;
}

/**
 * Tope por consulta. El 16-dic-2026 la base se atascó y cada página esperó
 * hasta que Vercel la mató a los 300 s, con sus conexiones ocupadas todo ese
 * rato y atascando a las demás. Pasado el tope la consulta se cancela en la
 * base y la página falla en segundos.
 */
const TOPE_MS = Number(process.env.DB_TOPE_MS) || 20_000;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- mismo tipo de fila que daba el driver de Neon
export async function sql<T = Record<string, any>>(textos: TemplateStringsArray, ...valores: unknown[]): Promise<Resultado<T>> {
  if (!process.env.SUPABASE_DB_URL) return sqlNeon(textos, ...(valores as Parameters<typeof sqlNeon>[1][])) as unknown as Promise<Resultado<T>>;
  const consulta = supabase()(textos, ...(valores.map((v) => (v === undefined ? null : v)) as never[]));
  let reloj: ReturnType<typeof setTimeout> | undefined;
  const tope = new Promise<never>((_, rechazar) => {
    reloj = setTimeout(() => {
      consulta.cancel();
      // Una conexión que se quedó a medio mensaje con el pooler no se recupera
      // cancelando: las siguientes consultas esperan detrás de ella. Se tira el
      // cliente entero y la próxima consulta abre conexiones nuevas.
      const viejo = cliente;
      cliente = null;
      viejo?.end({ timeout: 0 }).catch(() => {});
      rechazar(new Error(`La base no respondió en ${TOPE_MS / 1000} s; se canceló la consulta.`));
    }, TOPE_MS);
  });
  try {
    const filas = await Promise.race([consulta, tope]);
    return { rows: filas as unknown as T[], rowCount: filas.count };
  } finally {
    clearTimeout(reloj);
  }
}

export async function initDatabase() {
  await sql`
    CREATE TABLE IF NOT EXISTS admin_users (
      id SERIAL PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS hero_content (
      id SERIAL PRIMARY KEY,
      locale TEXT NOT NULL,
      headline TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      cta_services TEXT NOT NULL,
      cta_schedule TEXT NOT NULL,
      photo_url TEXT,
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(locale)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS social_links (
      id SERIAL PRIMARY KEY,
      label TEXT NOT NULL,
      handle TEXT NOT NULL,
      href TEXT NOT NULL,
      icon TEXT NOT NULL,
      sort_order INT DEFAULT 0
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS services (
      id SERIAL PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      icon TEXT NOT NULL,
      sort_order INT DEFAULT 0
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS services_i18n (
      id SERIAL PRIMARY KEY,
      service_id INT REFERENCES services(id) ON DELETE CASCADE,
      locale TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      UNIQUE(service_id, locale)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS testimonials (
      id SERIAL PRIMARY KEY,
      author TEXT NOT NULL,
      role TEXT NOT NULL,
      avatar_url TEXT,
      rating INT DEFAULT 5,
      sort_order INT DEFAULT 0
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS testimonials_i18n (
      id SERIAL PRIMARY KEY,
      testimonial_id INT REFERENCES testimonials(id) ON DELETE CASCADE,
      locale TEXT NOT NULL,
      quote TEXT NOT NULL,
      UNIQUE(testimonial_id, locale)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS payment_links (
      id TEXT PRIMARY KEY,
      client_name TEXT NOT NULL,
      client_email TEXT,
      client_address TEXT,
      description TEXT NOT NULL,
      amount NUMERIC(10,2) NOT NULL,
      currency TEXT DEFAULT 'EUR',
      status TEXT DEFAULT 'pending',
      stripe_session_id TEXT,
      receipt_number TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      paid_at TIMESTAMPTZ
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS business_info (
      id SERIAL PRIMARY KEY,
      name TEXT NOT NULL,
      address TEXT,
      email TEXT,
      phone TEXT,
      tax_id TEXT,
      tax_note TEXT,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS leads (
      id SERIAL PRIMARY KEY,
      campaign TEXT NOT NULL DEFAULT 'directo',

      -- contacto
      name TEXT NOT NULL,
      company TEXT,
      whatsapp TEXT NOT NULL,
      email TEXT,

      -- respuestas del filtro (claves definidas en lib/leads.ts)
      role TEXT,
      staff TEXT,
      country TEXT,
      country_other TEXT,
      payment_model TEXT,
      payroll_hours TEXT,
      services_month TEXT,
      urgency TEXT,

      -- calculado en el servidor, nunca enviado por el cliente
      score_value INT NOT NULL DEFAULT 0,
      score_intent INT NOT NULL DEFAULT 0,
      score_total INT NOT NULL DEFAULT 0,
      track TEXT NOT NULL DEFAULT 'servicio',
      qualified BOOLEAN NOT NULL DEFAULT FALSE,

      -- gestión
      status TEXT NOT NULL DEFAULT 'nuevo',
      notes TEXT,
      completed BOOLEAN NOT NULL DEFAULT FALSE,
      referral_contact TEXT,
      created_at TIMESTAMPTZ DEFAULT NOW(),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS leads_score_idx ON leads (score_total DESC)`;
  await sql`CREATE INDEX IF NOT EXISTS leads_campaign_idx ON leads (campaign)`;

  /**
   * Columnas del filtro que este archivo no declaraba.
   *
   * Las tres primeras se añadieron a mano en producción cuando el filtro dejó
   * de preguntar por el modelo de pago y pasó a preguntar por herramientas,
   * horas repetidas y freno. Funcionaban, pero solo en esa base: quien
   * recreara el esquema desde este archivo obtenía una tabla sin ellas y una
   * captura de leads que fallaba al primer INSERT. Un esquema que no está
   * escrito es un esquema que existe una sola vez.
   *
   * `aspiracion` es nueva: qué haría la persona con el tiempo que recupere. No
   * puntúa; es con lo que se abre el WhatsApp.
   *
   * `freno` y `herramientas` guardan ahora varias respuestas separadas por
   * coma. Siguen siendo TEXT, así que no hay conversión: lo que ya estaba
   * guardado con un solo valor se lee igual.
   */
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS herramientas TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS repetitivo TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS freno TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS aspiracion TEXT`;

  /**
   * Formulario «Quiero empezar a delegar» (lib/delegar/*).
   *
   * Todas son columnas nuevas y opcionales: los leads del formulario anterior
   * no las tienen y se siguen leyendo igual. `variante` separa unos de otros en
   * el panel. `role`, `staff`, `herramientas`, `company` y `email` se reutilizan
   * con los valores del formulario nuevo; `variante` dice cuál diccionario usar
   * para leerlos.
   *
   * `token` es lo que autoriza completar o corregir un lead desde el navegador:
   * sin él, cualquiera que adivinara un id podría reescribir el lead de otra
   * persona.
   *
   * La prioridad se guarda con su motivo en palabras, para que el panel diga
   * por qué un lead va primero y la regla se pueda revisar.
   */
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS variante TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS token TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS actividad TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS dolor TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS dolor_otro TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS herramientas_otro TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS busca TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS plazo TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS prioridad TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS prioridad_motivo TEXT`;
  await sql`ALTER TABLE leads ADD COLUMN IF NOT EXISTS utm TEXT`;

  /**
   * Opiniones de clientas: la nota que hoy no existe.
   *
   * La banda del home enseña estrellas solo si hay una media real. Esta tabla
   * es de dónde sale. Se recoge por un enlace privado que se manda a cada
   * clienta, no por un formulario público: tres personas, no un buzón abierto.
   *
   * `permiso` no tiene valor por defecto a propósito. Publicar el nombre de una
   * clienta junto a una nota es algo que se pregunta y se guarda, no algo que
   * se asume; sin un sí explícito, la opinión cuenta para la media y el nombre
   * no sale.
   */
  await sql`
    CREATE TABLE IF NOT EXISTS opiniones (
      id SERIAL PRIMARY KEY,
      nombre TEXT NOT NULL,
      empresa TEXT,
      nota INT NOT NULL CHECK (nota BETWEEN 1 AND 5),
      frase TEXT,
      permiso BOOLEAN NOT NULL,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `;

  // Add columns that may not exist yet
  await sql`ALTER TABLE hero_content ADD COLUMN IF NOT EXISTS photo_position TEXT DEFAULT '50% 25%'`;
  await sql`ALTER TABLE services ADD COLUMN IF NOT EXISTS image_url TEXT`;
  await sql`ALTER TABLE services_i18n ADD COLUMN IF NOT EXISTS benefit1 TEXT`;
  await sql`ALTER TABLE services_i18n ADD COLUMN IF NOT EXISTS benefit2 TEXT`;
  await sql`ALTER TABLE services_i18n ADD COLUMN IF NOT EXISTS benefit3 TEXT`;

  await sql`
    CREATE TABLE IF NOT EXISTS portfolio_content (
      id SERIAL PRIMARY KEY,
      locale TEXT NOT NULL,
      badge TEXT NOT NULL,
      title TEXT NOT NULL,
      role TEXT NOT NULL,
      description TEXT NOT NULL,
      profile_name TEXT NOT NULL,
      profile_subtitle TEXT NOT NULL,
      profile_bio TEXT NOT NULL,
      cta TEXT NOT NULL,
      highlight1_title TEXT NOT NULL,
      highlight1_desc TEXT NOT NULL,
      highlight2_title TEXT NOT NULL,
      highlight2_desc TEXT NOT NULL,
      highlight3_title TEXT NOT NULL,
      highlight3_desc TEXT NOT NULL,
      updated_at TIMESTAMPTZ DEFAULT NOW(),
      UNIQUE(locale)
    )
  `;
}
