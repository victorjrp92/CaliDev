import { Funnel_Display, Funnel_Sans } from "next/font/google";
import { zenKaku } from "@/fonts/zen-kaku";
import "@/styles/rutas/index.css";

const titulo = Funnel_Display({ subsets: ["latin"], variable: "--fuente-titulo", display: "swap" });
const texto = Funnel_Sans({ subsets: ["latin"], variable: "--fuente-texto", display: "swap" });

/**
 * La portada en español tiene su propia cáscara y gana a `[locale]` solo en
 * `/es`: las páginas interiores y los otros idiomas siguen en SEÑAL. Los estilos
 * van encapsulados en `.rutas-pagina` para que no se crucen con los de allí.
 */
export default function InicioLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="es"
      className={`rutas-html ${titulo.variable} ${texto.variable} ${zenKaku}`}
      data-scroll-behavior="smooth"
    >
      <body className="rutas-pagina">{children}</body>
    </html>
  );
}
