import { buscar, leerTema } from "@/lib/rutas/buscador";
import { porId, todos } from "@/lib/rutas/dom";
import { enlaceWhatsapp } from "@/lib/whatsapp";

/** Contesta con lo que ya dice la página. Si no está, lo dice y ofrece preguntarlo por WhatsApp. */
export function montarPreguntas(signal: AbortSignal): void {
  const forma = porId<HTMLFormElement>("pregunta-forma");
  const texto = porId<HTMLInputElement>("pregunta-texto");
  const caja = porId("respuesta");
  const temas = todos("[data-responde]").map(leerTema);

  function pintar(titulo: string, dice: string, enlace?: { texto: string; href: string }) {
    const h3 = document.createElement("h3");
    const p = document.createElement("p");
    h3.textContent = titulo;
    p.textContent = dice;
    caja.replaceChildren(h3, p);
    if (enlace) {
      const a = document.createElement("a");
      a.className = "enlace";
      a.textContent = enlace.texto;
      a.href = enlace.href;
      caja.append(a);
    }
    caja.hidden = false;
  }

  function responder(pregunta: string) {
    const tema = buscar(temas, pregunta);
    if (tema) {
      pintar(tema.titulo, tema.dice, tema.ancla ? { texto: "Verlo en la página", href: `#${tema.ancla}` } : undefined);
      return;
    }
    pintar("Eso no lo dice esta página", "Mándanos la pregunta y te contestamos nosotros.", {
      texto: "Enviarla por WhatsApp",
      href: enlaceWhatsapp(`Hola, vengo de calidev.dev y tengo una pregunta: ${pregunta}`),
    });
  }

  forma.addEventListener(
    "submit",
    (e) => {
      e.preventDefault();
      const pregunta = texto.value.trim();
      if (pregunta) responder(pregunta);
      else texto.focus();
    },
    { signal },
  );
  todos("#pregunta-ejemplos button").forEach((ejemplo) =>
    ejemplo.addEventListener(
      "click",
      () => {
        texto.value = ejemplo.textContent;
        responder(ejemplo.textContent);
      },
      { signal },
    ),
  );
}
