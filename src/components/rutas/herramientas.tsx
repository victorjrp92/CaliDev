import Image from "next/image";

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

/** Los logos de lo que usamos. */
export function Herramientas() {
  return (
    <section className="herramientas ancho" id="herramientas">
      <div>
        <h2>Herramientas que ya conoces, usadas con criterio</h2>
        <p>Elegimos la que te sirve, no la que está de moda.</p>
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
