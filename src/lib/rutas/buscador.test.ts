import assert from "node:assert/strict";
import { test } from "node:test";
import { buscar, leerTema } from "./buscador";
import type { Idioma } from "./idioma";
import { PREGUNTAS_FRECUENTES } from "./preguntas-frecuentes";

/** Lo mínimo de un bloque de la página para que lo lea `leerTema`, sin navegador. */
const temas = (idioma: Idioma) =>
  PREGUNTAS_FRECUENTES[idioma].map(({ pregunta, respuesta, claves }) =>
    leerTema({
      matches: () => true,
      querySelector: (selector: string) => ({ textContent: selector === "summary" ? pregunta : respuesta }),
      dataset: { claves },
      textContent: `${pregunta} ${respuesta}`,
    } as unknown as HTMLElement),
  );

const CASOS: Record<Idioma, [string, RegExp | null][]> = {
  es: [
    ["¿cuánto cuesta una página?", /cuesta/],
    ["software para abogados", /despachos legales/],
    ["¿qué clima hace hoy?", null],
  ],
  en: [
    ["what's the price of a website?", /How much/],
    ["software for lawyers", /law firms/],
    ["do you work with companies in the US?", /other countries/],
    ["who owns the code", /Who owns/],
    ["do you give refunds", null],
    ["what's the weather today", null],
  ],
};

for (const idioma of ["es", "en"] as const) {
  test(`el buscador contesta en ${idioma}, o dice que no está`, () => {
    for (const [pregunta, espera] of CASOS[idioma]) {
      const titulo = buscar(temas(idioma), pregunta)?.titulo;
      if (espera) assert.match(titulo ?? "", espera, pregunta);
      else assert.equal(titulo, undefined, pregunta);
    }
  });
}
