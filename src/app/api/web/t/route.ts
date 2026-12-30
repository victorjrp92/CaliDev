import { cookies } from "next/headers";
import { asegurarEsquema } from "@/lib/crm/esquema";
import { COOKIE_SESION } from "@/lib/crm/sesion";
import { leerEnvio, registrarPagina } from "@/lib/crm/web/registro";
import { COOKIE as COOKIE_SOCIAL } from "@/lib/social/sesion";

/**
 * Recibe el medidor de la web. Pública: contesta lo mismo cuente o no cuente la
 * página, para no dar pistas a quien la pruebe. No cuentan los robots, el
 * equipo (quien tiene abierta la sesión del CRM o de redes) ni las vistas
 * previas, que comparten la base con producción.
 */
export const dynamic = "force-dynamic";

const NADA = () => new Response(null, { status: 204 });

export async function POST(peticion: Request) {
  if (process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "development") return NADA();
  const crudo = await peticion.text();
  if (crudo.length > 12_000) return NADA();
  let cuerpo: unknown;
  try { cuerpo = JSON.parse(crudo); } catch { return NADA(); }
  const envio = leerEnvio(cuerpo);
  if (!envio) return NADA();
  const galletas = await cookies();
  if (galletas.has(COOKIE_SESION) || galletas.has(COOKIE_SOCIAL)) return NADA();
  const h = peticion.headers;
  // Quien pide que no lo midan, no se mide: lo promete la política de privacidad.
  if (h.get("sec-gpc") === "1" || h.get("dnt") === "1") return NADA();
  try {
    await asegurarEsquema();
    await registrarPagina(envio, {
      ip: h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "",
      navegador: h.get("user-agent") ?? "",
      idioma: h.get("accept-language") ?? "",
      pais: h.get("x-vercel-ip-country")?.match(/^[A-Z]{2}$/)?.[0] ?? null,
      host: h.get("host") ?? "",
    });
  } catch (e) {
    console.error("Medición web:", e);
  }
  return NADA();
}
