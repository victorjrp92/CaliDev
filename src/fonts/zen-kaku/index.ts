import localFont from "next/font/local";

/**
 * Zen Kaku Gothic New Bold (licencia OFL) solo para 整理.
 *
 * Con `next/font/google` venía el alfabeto japonés entero: 94 KB de estilos por
 * dos caracteres. Estos son los dos trozos que los contienen, y el navegador no
 * los baja hasta que los va a pintar.
 */
const sei = localFont({
  src: "./sei.woff2",
  weight: "700",
  variable: "--fuente-japonesa-sei",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+6574" }],
});

const ri = localFont({
  src: "./ri.woff2",
  weight: "700",
  variable: "--fuente-japonesa-ri",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+7406" }],
});

export const zenKaku = `${sei.variable} ${ri.variable}`;
