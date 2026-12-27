import Image from "next/image";
import type { ConIdioma } from "@/lib/rutas/idioma";

const LOGOS = [
  ["claude", "Claude"],
  ["openai", "OpenAI"],
  ["gemini", "Gemini"],
  ["nextjs", "Next.js"],
  ["react", "React"],
  ["python", "Python"],
  ["firebase", "Firebase"],
  ["vercel", "Vercel"],
  ["whatsapp", "WhatsApp"],
];

const TEXTO = {
  es: {
    titulo: "Herramientas que ya conoces, usadas con criterio",
    texto: "Elegimos la que te sirve, no la que está de moda.",
  },
  en: {
    titulo: "Tools you already know, used with good judgment",
    texto: "We pick the one that works for you, not the one in fashion.",
  },
};

/** Los logos de lo que usamos. */
export function Herramientas({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  return (
    <section className="herramientas ancho" id="herramientas">
      <div>
        <h2>{t.titulo}</h2>
        <p>{t.texto}</p>
      </div>
      <ul>
        {LOGOS.map(([archivo, nombre]) => (
          <li key={archivo}>
            <Image src={`/rutas/logos/${archivo}.svg`} width={34} height={34} alt="" />
            {nombre}
          </li>
        ))}
      </ul>
    </section>
  );
}
