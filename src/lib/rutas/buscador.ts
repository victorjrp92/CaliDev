/** Busca una respuesta en lo que ya dice la página, sin salir a internet. */

export type Tema = {
  titulo: string;
  dice: string;
  /** Id de la sección donde está, si no es una pregunta frecuente. */
  ancla?: string;
  /** Palabras que dicen qué se pregunta (precio, plazo); van marcadas con «!». */
  fuertes: Set<string>;
  claves: Set<string>;
  enTitulo: Set<string>;
  enTexto: Set<string>;
};

/** En español y en inglés: las dos páginas usan el mismo buscador. */
const VACIAS = new Set(
  (
    "a al algo ante asi con como cual cuales cuanto cuantos cuantas de del desde donde el ella ellos en entre era es " +
    "esa ese eso esta estan este esto estoy fue ha hacen hacer hago hay la las le les lo los mas me mi mis muy no nos " +
    "o para pero por porque puede pueden puedo que quiero se ser si sin sobre son soy su sus tambien te tengo tiene " +
    "tienen tu tus un una uno unos usted ustedes va y ya yo necesito trabajo negocio empresa " +
    "an and any are be but can could did do does doing for from get give got had has have having he her his how i if in is it " +
    "its just make many my of on or our she should so some than that the their them there these they this to too us use was " +
    "we were what when which who why will with would you your need want work works working business company please"
  ).split(" "),
);

const plano = (texto: string) =>
  texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]+/g, " ");
/** «contratistas» y «contratista» cuentan como la misma palabra. */
const raiz = (palabra: string) => (palabra.length > 6 ? palabra.slice(0, 6) : palabra.replace(/s$/, ""));
const separar = (texto: string) => plano(texto).split(" ").filter(Boolean);
const palabras = (texto: string) =>
  separar(texto)
    .filter((palabra) => !VACIAS.has(palabra))
    .map(raiz);

/** Lee un bloque marcado con `data-responde`. */
export function leerTema(bloque: HTMLElement): Tema {
  const esPregunta = bloque.matches("details");
  const texto = (selector: string) => bloque.querySelector(selector)?.textContent.trim() ?? "";
  const titulo = texto(esPregunta ? "summary" : "h2,h3");
  const claves = bloque.dataset.claves ?? "";
  return {
    titulo,
    dice: texto(esPregunta ? "p" : "p:not(.gancho)"),
    ancla: bloque.dataset.ancla,
    fuertes: new Set((claves.match(/![^ ]+/g) ?? []).map((clave) => raiz(plano(clave).trim()))),
    claves: new Set(separar(claves).map(raiz)),
    enTitulo: new Set(palabras(titulo)),
    enTexto: new Set(palabras(bloque.textContent)),
  };
}

/** El tema que mejor contesta, o nada si la página no lo dice. */
export function buscar(temas: Tema[], pregunta: string): Tema | null {
  const buscadas = [...new Set(palabras(pregunta))];
  let mejor: Tema | null = null;
  let puntos = 0;
  for (const tema of temas) {
    let suma = 0;
    for (const palabra of buscadas) {
      if (tema.fuertes.has(palabra)) suma += 10;
      if (tema.claves.has(palabra)) suma += 3;
      if (tema.enTitulo.has(palabra)) suma += 2;
      if (tema.enTexto.has(palabra)) suma += 1;
    }
    if (suma > puntos) {
      mejor = tema;
      puntos = suma;
    }
  }
  if (!mejor || puntos < 3) return null;
  // Reconocer una palabra suelta de muchas no es entender la pregunta: mejor decir que no está.
  const { claves, enTexto } = mejor;
  const conocidas = buscadas.filter((palabra) => claves.has(palabra) || enTexto.has(palabra)).length;
  return puntos >= 10 || conocidas * 2 >= buscadas.length ? mejor : null;
}
