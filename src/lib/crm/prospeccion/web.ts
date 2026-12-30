import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/**
 * Lee la web pública de un prospecto: portada y hasta tres páginas suyas
 * (contacto, nosotros, trabaje con nosotros). La dirección viene de Google
 * Maps, o sea de un desconocido: solo http(s) a direcciones públicas, revisadas
 * también en cada redirección, con tope de tiempo y de tamaño. Lo que diga la
 * página es dato, nunca instrucción.
 */
export type Web = { texto: string; correos: string[] };
export type Lector = (url: string) => Promise<Web | null>;

const TOPE_BYTES = 900_000;
const AGENTE = "Mozilla/5.0 (compatible; lector-web/1.0)";

/** ¿La IP es de una red privada, local o reservada? */
export function ipPrivada(ip: string): boolean {
  const v4 = ip.replace(/^::ffff:/i, "");
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168);
  }
  return !/^[23]/.test(ip); // IPv6 pública: 2000::/3
}

/** shortcut: revisa la IP antes de conectar, no la fija; si algún día corre junto a servicios internos, conectar a la IP ya revisada. */
async function esPublica(u: URL): Promise<boolean> {
  if (!/^https?:$/.test(u.protocol) || u.port || u.username || isIP(u.hostname.replace(/^\[|\]$/g, "")) || !u.hostname.includes(".")) return false;
  const ips = await lookup(u.hostname, { all: true }).catch(() => []);
  return ips.length > 0 && !ips.some((x) => ipPrivada(x.address));
}

async function bajar(url: string): Promise<{ html: string; url: string } | null> {
  try {
    const senal = AbortSignal.timeout(9000);
    let u = new URL(url);
    for (let salto = 0; salto < 5; salto++) {
      if (!(await esPublica(u))) return null;
      const r = await fetch(u, { headers: { "User-Agent": AGENTE, "Accept-Language": "es" }, redirect: "manual", signal: senal });
      const destino = r.status >= 300 && r.status < 400 ? r.headers.get("location") : null;
      if (destino) {
        u = new URL(destino, u);
        continue;
      }
      if (!r.ok || !r.body || !/html/.test(r.headers.get("content-type") ?? "")) return null;
      const trozos: Uint8Array[] = [];
      let bytes = 0;
      for await (const t of r.body as unknown as AsyncIterable<Uint8Array>) {
        trozos.push(t);
        if ((bytes += t.length) > TOPE_BYTES) break;
      }
      return { html: Buffer.concat(trozos).toString("utf8"), url: u.href };
    }
  } catch {
    // Web caída, lenta o mal configurada: se trata igual que una que no abre.
  }
  return null;
}

/** Cloudflare esconde los correos con un XOR contra el primer byte. */
function descifrar(h: string): string {
  const k = parseInt(h.slice(0, 2), 16);
  let s = "";
  for (let i = 2; i < h.length; i += 2) s += String.fromCharCode(parseInt(h.slice(i, i + 2), 16) ^ k);
  return s;
}

const FALSO = /\.(png|jpe?g|webp|gif|svg|js|css)$|sentry|wixpress|example|ejemplo|dominio|tucorreo|yourdomain|domain\.com|godaddy|^(correo|email|usuario)@/;

export function correosDe(html: string): string[] {
  const s = new Set<string>();
  for (const m of html.matchAll(/data-cfemail="([0-9a-f]+)"/g)) s.add(descifrar(m[1]).toLowerCase());
  // Las etiquetas se cambian por espacios para que «correo</a>enviar» no quede pegado.
  const limpio = html.replace(/&#64;|%40/g, "@").replace(/<[^>]*mailto:([^"'?>]+)[^>]*>/gi, " $1 ").replace(/<[^>]+>/g, " ");
  for (const m of limpio.matchAll(/[a-z0-9._+-]{2,40}@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,10}/gi)) s.add(m[0].toLowerCase().replace(/^(u003e|20)/, ""));
  return [...s].filter((c) => !FALSO.test(c)).slice(0, 12);
}

export const textoDeHtml = (html: string) =>
  html.replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();

const leer: Lector = async (url) => {
  const p = (await bajar(url)) ?? (await bajar(url.replace(/^https:/, "http:")));
  if (!p) return null;
  const casa = new URL(p.url).hostname;
  const enlaces = new Set<string>();
  for (const [, h] of p.html.matchAll(/href=["']([^"'#]+)["']/gi)) {
    if (!/contact|nosotros|quienes|empresa|servicio|trabaj/i.test(h) || !URL.canParse(h, p.url)) continue;
    const u = new URL(h, p.url);
    if (u.hostname === casa && u.href !== p.url) enlaces.add(u.href);
  }
  const otras = (await Promise.all([...enlaces].slice(0, 3).map(bajar))).flatMap((x) => (x ? [x.html] : []));
  const paginas = [p.html, ...otras];
  return { texto: paginas.map(textoDeHtml).join(" || ").slice(0, 8000), correos: [...new Set(paginas.flatMap(correosDe))] };
};

let actual: Lector = leer;
export function usarLector(fn: Lector | null) {
  actual = fn ?? leer;
}
export const leerWeb: Lector = (url) => actual(url);
