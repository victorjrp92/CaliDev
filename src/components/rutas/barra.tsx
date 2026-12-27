import Image from "next/image";
import type { ConIdiomaDelSitio } from "@/lib/rutas/idioma";
import { enlaceWhatsapp } from "@/lib/whatsapp";

const TEXTO = {
  es: {
    enlaces: [
      { href: "#rutas", texto: "Qué resolvemos" },
      { href: "#sistemas-titulo", texto: "Sistemas" },
      { href: "#servicios", texto: "Servicios" },
      { href: "#caso", texto: "Resultados" },
      { href: "#equipo", texto: "Equipo" },
      { href: "#preguntas", texto: "Preguntas" },
      { href: "/es/blog", texto: "Blog" },
    ],
    marca: "Cali Dev, inicio",
    principal: "Principal",
    movil: "Principal, móvil",
    menu: "Menú",
    boton: "Escríbenos",
    mensaje: "Hola, vengo de calidev.dev y quiero contarles lo que necesito.",
  },
  en: {
    enlaces: [
      { href: "#rutas", texto: "What we solve" },
      { href: "#sistemas-titulo", texto: "Systems" },
      { href: "#servicios", texto: "Services" },
      { href: "#caso", texto: "Results" },
      { href: "#equipo", texto: "Team" },
      { href: "#preguntas", texto: "Questions" },
      { href: "/en/blog", texto: "Blog" },
    ],
    marca: "Cali Dev, home",
    principal: "Main",
    movil: "Main, mobile",
    menu: "Menu",
    boton: "Message us",
    mensaje: "Hi, I found you on calidev.dev and I'd like to tell you what I need.",
  },
  de: {
    enlaces: [
      { href: "/de", texto: "Startseite" },
      { href: "/de/about", texto: "Über uns" },
      { href: "/de/contact", texto: "Kontakt" },
      { href: "/de/blog", texto: "Blog" },
    ],
    marca: "Cali Dev, Startseite",
    principal: "Hauptmenü",
    movil: "Hauptmenü, mobil",
    menu: "Menü",
    boton: "Schreib uns",
    mensaje: "Hallo, ich komme von calidev.dev und möchte euch erzählen, was ich brauche.",
  },
};

/** Barra fija con el menú; en el celular el menú va en un desplegable. */
export function Barra({ idioma, seccion }: ConIdiomaDelSitio) {
  const t = TEXTO[idioma];
  // Fuera del inicio, «#servicios» tiene que llevar primero a la página de inicio.
  const enlaces = t.enlaces.map(({ href, texto }) => ({
    href: seccion && href.startsWith("#") ? `/${idioma}${href}` : href,
    texto,
  }));
  return (
    <header className="barra" id="barra">
      <div className="ancho barra-in">
        <a className="marca" href={seccion ? `/${idioma}` : "#inicio"} aria-label={t.marca}>
          <Image src="/rutas/logo-tinta.png" width={50} height={25} alt="" loading="eager" />
          <span>Cali Dev</span>
        </a>
        <nav className="menu" aria-label={t.principal}>
          {enlaces.map(({ href, texto }) => (
            <a key={href} href={href}>{texto}</a>
          ))}
        </nav>
        <a className="boton boton-tinta boton-chico" href={enlaceWhatsapp(t.mensaje)}>
          {t.boton}
        </a>
        <details className="menu-movil" id="menu-movil">
          <summary aria-label={t.menu}><i aria-hidden="true" /></summary>
          <nav aria-label={t.movil}>
            {enlaces.map(({ href, texto }) => (
              <a key={href} href={href}>{texto}</a>
            ))}
          </nav>
        </details>
      </div>
    </header>
  );
}
