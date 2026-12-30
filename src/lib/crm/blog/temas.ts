import { preguntarModelo, textoDe } from "../agentes/modelo";
import { sinTildes, type Palabra } from "./palabras";
import type { ProductoBlog } from "./productos";

/**
 * De todo lo que la gente busca, qué vale un artículo. El modelo solo elige de
 * la lista; la palabra y su volumen salen de Google, no de él.
 */
export type Tema = Palabra & { tema: string };
const MAXIMO = 6;

const encargo = (p: ProductoBlog, palabras: readonly Palabra[], usadas: readonly string[]) => `Eliges temas para el blog de una empresa que hace software para negocios pequeños.

LECTOR: ${p.lector}.

Estas son búsquedas reales en Google, con cuántas veces se hacen al mes:
${palabras.map((x) => `- ${x.palabra} (${x.volumen})`).join("\n")}

${usadas.length ? `Ya hay artículo o tema para: ${usadas.join("; ")}. No repitas ninguno ni una variante.\n\n` : ""}Elige hasta ${MAXIMO} que escribiría ESE lector cuando tiene un problema en su negocio y para las que un artículo práctico sea la respuesta.

Descarta:
- las de quien busca empleo, una carrera, un curso o una definición para una tarea;
- las que nombran una empresa, una marca o un programa ajeno;
- las que piden saber qué dice la ley;
- las que significan lo mismo que otra que ya elegiste: quédate con la más natural.

"palabra" va copiada tal cual de la lista. "tema" dice en una frase qué problema resuelve el artículo y qué se lleva el lector para usar el mismo día (una plantilla, una lista, un paso a paso).

Responde JSON: {"temas": [{"palabra": "...", "tema": "..."}]}`;

export async function elegirTemas(p: ProductoBlog, palabras: readonly Palabra[], usadas: readonly string[]): Promise<Tema[]> {
  if (!palabras.length) return [];
  const r = await preguntarModelo(encargo(p, palabras, usadas));
  const porLlave = new Map(palabras.map((x) => [sinTildes(x.palabra), x]));
  const elegidos: Tema[] = [];
  for (const t of Array.isArray(r.temas) ? r.temas : []) {
    const llave = sinTildes(textoDe(t?.palabra, 80) ?? "");
    const palabra = porLlave.get(llave);
    const tema = textoDe(t.tema, 400);
    if (!palabra || !tema) continue;
    porLlave.delete(llave);
    elegidos.push({ ...palabra, tema });
  }
  return elegidos.slice(0, MAXIMO);
}
