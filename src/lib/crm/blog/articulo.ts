import { ErrorCrm } from "../actor";
import { listaDe, preguntarModelo, textoDe } from "../agentes/modelo";
import { sinTildes } from "./palabras";
import type { ProductoBlog } from "./productos";

/**
 * Escribe un artículo del blog y no lo deja pasar si inventa algo. Un artículo
 * publicado habla en nombre de la empresa: cifras, leyes, clientes y promesas
 * solo pueden salir de un texto aprobado (el `cierre` del producto).
 */
export type Articulo = { titulo: string; descripcion: string; etiquetas: string[]; cuerpo: string };

const TITULO = [20, 70] as const;
const DESCRIPCION = [70, 160] as const;
const CUERPO = [3500, 9000] as const;
const SECCIONES = 3;

/** Lo que no puede aparecer, y cómo se le explica al modelo para que lo corrija. */
const PROHIBIDO: readonly (readonly [RegExp, string])[] = [
  [/https?:|www\.|\]\(/i, "quita los enlaces"],
  [/<\/?[a-z!]/i, "quita las etiquetas HTML"],
  [/^#\s/m, "no uses títulos con un solo #; empieza con un párrafo y usa ##"],
  [/\d\s*%|por ciento/i, "quita los porcentajes: no tienes de dónde sacarlos"],
  [/según (un |una |varios |diversos )?(estudio|encuesta|informe|dato|estadística|experto)|está (demostrado|comprobado)|los estudios/i, "quita los estudios, estadísticas y expertos"],
  [/\b(ley|decreto|resolución|artículo)\s+(n[.°ºo]*\s*)?\d|la ley (exige|obliga|permite|dice|establece)|(por|según la) ley\b|legalmente|máximo legal|código sustantivo|estatuto de los trabajadores/i, "no digas qué exige la ley: que lo confirme con su contador o su abogado"],
  [/nuestros? clientes?|hemos (ayudado|trabajado|visto)|nuestra experiencia|ofrecemos|contáctanos/i, "no hables de nosotros ni de clientes nuestros"],
  [/servinomic|seiri|cali ?dev/i, "no nombres nuestros productos ni la empresa"],
  [/en el mundo actual|era digital|hoy más que nunca|potenci(ar|a|e)\b|revolucion|optimiz|en conclusión|en resumen|sin duda|es fundamental|es crucial|clave del éxito|al siguiente nivel|—/i, "quita las frases hechas («era digital», «potenciar», «optimizar», «en conclusión», «es fundamental») y las rayas largas"],
];

const fuera = (n: number, [min, max]: readonly [number, number]) => n < min || n > max;

/** Todo lo que está mal, junto: así el segundo intento lo arregla de una vez. */
export function problemasDeArticulo(a: Articulo, palabra: string, trato: ProductoBlog["trato"]): string[] {
  const todo = `${a.titulo}\n${a.descripcion}\n${a.cuerpo}`;
  const claves = sinTildes(palabra).split(/\s+/).filter((x) => x.length > 3);
  const falta = (texto: string) => claves.some((x) => !sinTildes(texto).includes(x));
  const p: string[] = [];
  if (fuera(a.titulo.length, TITULO)) p.push(`el título tiene ${a.titulo.length} caracteres; van de ${TITULO[0]} a ${TITULO[1]}`);
  if (fuera(a.descripcion.length, DESCRIPCION)) p.push(`la descripción tiene ${a.descripcion.length} caracteres; van de ${DESCRIPCION[0]} a ${DESCRIPCION[1]}`);
  if (fuera(a.cuerpo.length, CUERPO)) p.push(`el cuerpo tiene ${a.cuerpo.length} caracteres; van de ${CUERPO[0]} a ${CUERPO[1]}`);
  if ((a.cuerpo.match(/^## /gm) ?? []).length < SECCIONES) p.push(`faltan secciones: mínimo ${SECCIONES} títulos con ##`);
  if (falta(a.titulo)) p.push(`el título no dice «${palabra}»`);
  if (falta(a.cuerpo.slice(0, 600))) p.push(`el primer párrafo no dice «${palabra}»`);
  for (const [patron, arreglo] of PROHIBIDO) if (patron.test(todo)) p.push(arreglo);
  if (trato === "tú" ? /\busted(es)?\b/i.test(todo) : /(^|[^\p{L}])(tú|tu|tus|te|contigo)(?![\p{L}])/iu.test(todo)) p.push(`trata al lector de «${trato}», siempre`);
  return p;
}

const encargo = (p: ProductoBlog, palabra: string, tema: string, mal: readonly string[]) => `Escribes un artículo de blog en español para que lo encuentre en Google quien busca «${palabra}».

LECTOR: ${p.lector}. No sabe de tecnología ni le interesa: quiere resolver su problema hoy.
TEMA: ${tema}

CÓMO DEBE SER
- Tiene que servir solo, con papel, un cuaderno o Excel, sin comprar nada. Si el lector lo aplica hoy, ya ganó algo.
- La respuesta va en el primer párrafo, que también dice «${palabra}». Nada de introducciones.
- Incluye algo listo para copiar: una tabla en markdown con datos de ejemplo, una lista de chequeo o un paso a paso.
- Los ejemplos son inventados y se nota: di «por ejemplo» y usa nombres de pila.
- Cierra con las señales de que el papel o Excel ya no alcanzan. No recomiendes ningún programa: eso lo ponemos nosotros después.
- Trata al lector de «${p.trato}». Frases cortas y palabras de todos los días; que lo entienda alguien que no terminó el colegio.
- Títulos de sección con ##, que se entiendan leídos solos. Mínimo ${SECCIONES}.
- Entre ${CUERPO[0] + 500} y ${CUERPO[1] - 1500} caracteres.

LO QUE NO PUEDE LLEVAR
- Porcentajes, estudios, estadísticas ni expertos.
- Lo que dice la ley: si el tema la toca, di que lo confirme con su contador o su abogado.
- Enlaces, HTML, nombres de empresas o de programas (Excel y WhatsApp sí).
- «Nosotros», «nuestros clientes», promesas o ventas.
- Frases hechas: «en el mundo actual», «era digital», «potenciar», «optimizar», «en conclusión», «es fundamental». Tampoco rayas largas (—).

TÍTULO: de ${TITULO[0]} a ${TITULO[1]} caracteres, dice «${palabra}» y lo que el lector se lleva.
DESCRIPCIÓN: de ${DESCRIPCION[0]} a ${DESCRIPCION[1]} caracteres; es lo que se lee debajo del título en Google.
ETIQUETAS: de 2 a 4, de una a tres palabras.
${mal.length ? `\nTu intento anterior no sirvió. Corrige todo esto:\n${mal.map((x) => `- ${x}`).join("\n")}\n` : ""}
Responde JSON: {"titulo": "...", "descripcion": "...", "etiquetas": ["..."], "cuerpo": "markdown, sin repetir el título"}`;

export async function escribirArticulo(p: ProductoBlog, palabra: string, tema: string): Promise<Articulo> {
  let mal: string[] = [];
  for (let i = 0; i < 2; i++) {
    const r = await preguntarModelo(encargo(p, palabra, tema, mal));
    const a: Articulo = {
      titulo: textoDe(r.titulo, 200) ?? "",
      descripcion: textoDe(r.descripcion, 400) ?? "",
      etiquetas: listaDe(r.etiquetas, 4, 40),
      cuerpo: textoDe(r.cuerpo, 20_000) ?? "",
    };
    mal = problemasDeArticulo(a, palabra, p.trato);
    if (!mal.length) return { ...a, cuerpo: `${a.cuerpo}\n\n---\n\n${p.cierre}` };
  }
  throw new ErrorCrm(422, "articulo_no_sirve", `El artículo no pasó el control: ${mal.join("; ")}.`);
}
