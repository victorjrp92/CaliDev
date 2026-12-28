/** Los idiomas que ya tienen la página de inicio nueva. */
export type Idioma = "es" | "en";

export type ConIdioma = { idioma: Idioma };

/** El alemán solo usa la barra y el pie, en el blog; su portada sigue siendo la anterior. */
export type ConIdiomaDelSitio = {
  idioma: Idioma | "de";
  /** Dónde está la página dentro del idioma; vacío en la de inicio. */
  seccion?: "/blog";
};
