import type { Idioma } from "@/lib/rutas/idioma";
import { PREGUNTAS_FRECUENTES } from "@/lib/rutas/preguntas-frecuentes";
import { SITIO } from "@/lib/sitio";

/** La misma ficha de empresa que llevan las demás páginas públicas. */
export const FICHA_EMPRESA = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: "CaliDev",
  description:
    "Consultoría de estrategia digital y de negocio: sistemas de operaciones, aplicaciones, sitios web y automatizaciones.",
  url: SITIO,
  serviceType: ["Business Strategy Consulting", "App Development", "Web Development", "Business Automation"],
  areaServed: ["CO", "DE", "AU"],
};

/** Solo las que se ven al entrar: las de un sector están ocultas hasta que alguien lo elige. */
export const fichaPreguntas = (idioma: Idioma) => ({
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: PREGUNTAS_FRECUENTES[idioma].filter(({ sector }) => !sector).map(({ pregunta, respuesta }) => ({
    "@type": "Question",
    name: pregunta,
    acceptedAnswer: { "@type": "Answer", text: respuesta },
  })),
});
