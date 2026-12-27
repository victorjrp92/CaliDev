import Image from "next/image";
import { enlaceWhatsapp } from "@/lib/whatsapp";

const ENLACES = [
  { href: "#rutas", texto: "Qué resolvemos" },
  { href: "#sistemas-titulo", texto: "Sistemas" },
  { href: "#servicios", texto: "Servicios" },
  { href: "#caso", texto: "Resultados" },
  { href: "#equipo", texto: "Equipo" },
  { href: "#preguntas", texto: "Preguntas" },
  { href: "/es/blog", texto: "Blog" },
];

/** Barra fija con el menú; en el celular el menú va en un desplegable. */
export function Barra() {
  return (
    <header className="barra" id="barra">
      <div className="ancho barra-in">
        <a className="marca" href="#inicio" aria-label="Cali Dev, inicio">
          <Image src="/rutas/logo-tinta.png" width={50} height={25} alt="" loading="eager" />
          <span>Cali Dev</span>
        </a>
        <nav className="menu" aria-label="Principal">
          {ENLACES.map(({ href, texto }) => (
            <a key={href} href={href}>{texto}</a>
          ))}
        </nav>
        <a
          className="boton boton-tinta boton-chico"
          href={enlaceWhatsapp("Hola, vengo de calidev.dev y quiero contarles lo que necesito.")}
        >
          Escríbenos
        </a>
        <details className="menu-movil" id="menu-movil">
          <summary aria-label="Menú"><i aria-hidden="true" /></summary>
          <nav aria-label="Principal, móvil">
            {ENLACES.map(({ href, texto }) => (
              <a key={href} href={href}>{texto}</a>
            ))}
          </nav>
        </details>
      </div>
    </header>
  );
}
