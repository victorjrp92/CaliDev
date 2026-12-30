import { Funnel_Display, Funnel_Sans } from "next/font/google";
import type { ReactNode } from "react";
import { Medidor } from "@/components/medidor";
import { zenKaku } from "@/fonts/zen-kaku";
import "@/styles/rutas/index.css";

const titulo = Funnel_Display({ subsets: ["latin"], variable: "--fuente-titulo", display: "swap" });
const texto = Funnel_Sans({ subsets: ["latin"], variable: "--fuente-texto", display: "swap" });

/**
 * El documento de las páginas con el diseño «Rutas»: las portadas `/es` y `/en`
 * y el blog. El resto sigue en SEÑAL; los estilos van encapsulados en
 * `.rutas-pagina` para que no se crucen.
 */
export function Cascara({ idioma, children }: { idioma: string; children: ReactNode }) {
  return (
    <html
      lang={idioma}
      className={`rutas-html ${titulo.variable} ${texto.variable} ${zenKaku}`}
      data-scroll-behavior="smooth"
    >
      <body className="rutas-pagina">
        {children}
        <Medidor conTexto />
      </body>
    </html>
  );
}
