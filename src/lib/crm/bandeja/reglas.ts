import { createHash } from "node:crypto";
import { sinTildes } from "../blog/palabras";
import { SITIO } from "../prospeccion/reparto";
import { NO_ES_TEXTO } from "./whatsapp";

/**
 * Lo que el asistente nunca decide solo (spec-ventas-agentico.md §4.2). Va en
 * código y no en el prompt: un precio no puede depender de que el modelo haga caso.
 * Ante la duda pasa a una persona; pasar de más solo cuesta una respuesta humana.
 */
const PASES: [string, RegExp][] = [
  ["Pide hablar con una persona", /\b((hablar|comunicar(me|se)?|contactar(me)?|pasa(r|me|rme)?|atienda|atender) (con |a )?(un |una |algun |alguna )?(alguien|persona|humano|asesora?|agente|victor|karen|ejecutiv[oa]|encargad[oa])|(quiero|necesito|prefiero|hay) (a )?(un |una |algun |alguna )?(persona|humano|asesora?|alguien)|persona real|llam(en|eme|enme|ame)|human|real person|(talk|speak) (to|with)|call me)\b/],
  ["Pregunta por el precio", /\b(precios?|cuanto(?! (dura|tiempo|se? ?demora|se? ?tarda))|costos?|cuestan?|tarifas?|cotiza\w*|presupuestos?|planes|mensualidad(es)?|valor|prices?|pricing|how much|costs?|quote)\b/],
  ["Pide un descuento", /\b(descuentos?|rebajas?|promocion(es)?|ofertas?|discounts?)\b/],
  ["Habla de contrato o factura", /\b(contratos?|contratar\w*|contratacion|clausulas?|firmar|facturas?|facturacion|contracts?|invoices?)\b/],
  ["Tiene una queja", /\b(quejas?|quejarme|reclamos?|reclamar|reembolsos?|devolucion|devuelvan|estafa\w*|no (me |nos )?(funciona|sirve|responden|contestan)|pesim[oa]|denuncia\w*|mal servicio|complain\w*|complaint|refund|scam|not working|doesn'?t work)\b/],
];

/** Por qué este mensaje lo contesta una persona; null si lo puede contestar el asistente. */
export function motivoDePase(texto: string): string | null {
  if (NO_ES_TEXTO.test(texto)) return "Mandó algo que no es texto";
  const t = sinTildes(texto);
  return PASES.find(([, r]) => r.test(t))?.[0] ?? null;
}

/** Solo si es TODO el mensaje: «quiero dar de baja a un empleado» no es una baja. */
const BAJA = /^\s*(baja|dar(me)? de baja|quiero darme de baja|unsubscribe|stop|no me (escriban|escribas|contacten)( mas)?)[\s.!,]*(por favor|gracias|please)?[\s.!]*$/;
export const pideBajaWhatsApp = (texto: string) => BAJA.test(sinTildes(texto));

const DINERO = /[$€]|\d\s*(%|por ciento|percent|pesos|cop|usd|euros?|dolares|dollars|millones|mil\b)|\b(gratis|gratuit\w*|sin costo|descuentos?|precios?|costos?|cuestan?|tarifas?|garantiz\w*|free|discounts?|prices?|costs?|guarantee\w*)\b/;
/** Clientes que no se nombran a terceros: huella SHA-256 (16 caracteres) del nombre en minúsculas y sin tildes, porque el repositorio es público. La última es la de prueba. */
const RESERVADOS = new Set(["46f4739ad7e1f5bf", "1fe2349d8f0c7ba0", "3c2d40bcae94ea4b", "c1ce40ad5514407c", "8343b5d0a8249d52"]);
const LARGOS_RESERVADOS = [5, 8, 9, 13];
const huella = (t: string) => createHash("sha256").update(t).digest("hex").slice(0, 16);
const nombraReservado = (t: string) => LARGOS_RESERVADOS.some((n) => Array.from({ length: Math.max(0, t.length - n + 1) }, (_, i) => t.slice(i, i + n)).some((x) => RESERVADOS.has(huella(x))));
export const MAXIMO_RESPUESTA = 700;

/** Qué impide mandar lo que escribió el modelo; null si se puede. */
export function problemaDeRespuesta(respuesta: string): string | null {
  const t = sinTildes(respuesta);
  if (respuesta.length > MAXIMO_RESPUESTA) return "muy larga";
  if (DINERO.test(t)) return "habla de dinero o promete algo";
  if (nombraReservado(t)) return "nombra a un cliente";
  if (/\S@\S|\d{7,}/.test(t.replace(/[\s().-](?=\d)/g, ""))) return "trae un correo o un teléfono";
  const nuestro = new URL(SITIO()).hostname;
  const enlaces = t.match(/(https?:\/\/|www\.)\S+|\b[a-z0-9-]+(\.[a-z0-9-]+)*\.(com|co|dev|net|org|io|app|info|ly|me)\b\S*/g) ?? [];
  const ajeno = enlaces.some((e) => {
    try {
      return new URL((/^https?:/.test(e) ? e : `https://${e}`).replace(/[.,;:!?)\]]+$/, "")).hostname !== nuestro;
    } catch {
      return true;
    }
  });
  return ajeno ? "trae un enlace que no es nuestro" : null;
}

/** Para las frases fijas del asistente; lo demás lo escribe el modelo en el idioma de la persona. */
export const esIngles = (texto: string) => {
  const t = sinTildes(texto);
  const cuenta = (r: RegExp) => (t.match(r) ?? []).length;
  return cuenta(/\b(the|what|how|you|your|hello|hi|is|are|do|does|can|please|thanks|i|we|my|with|for|much)\b/g) > cuenta(/\b(el|la|que|de|como|hola|para|por|es|son|puedo|quiero|gracias|un|una|con|mi|su|buenas|buenos)\b/g);
};
