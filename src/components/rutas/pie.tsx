import Link from "next/link";
import Image from "next/image";
import { NUMERO_WHATSAPP_VISIBLE, enlaceWhatsapp } from "@/lib/whatsapp";

/** Pie con los productos, el blog, el contacto y los idiomas. */
export function Pie() {
  return (
    <footer className="pie">
      <div className="ancho pie-in">
        <p className="pie-marca">
          <Image src="/rutas/logo-blanco.png" width={72} height={36} alt="Cali Dev" />
          <span>Consultoría y software para empresas. Cali, Frankfurt y Sídney.</span>
        </p>
        <nav aria-label="Pie">
          <Link href="/servinomic">ServiNomic</Link>
          <a href="https://seiricon.com">Seiricon</a>
          <Link href="/es/about">Nosotros</Link>
          <Link href="/es/blog">Blog</Link>
          <Link href="/es/contact">Contacto</Link>
          <Link href="/es/privacy">Privacidad</Link>
        </nav>
        <div className="pie-blog">
          <p>Del blog</p>
          <Link href="/es/blog/manual-de-tu-empresa-con-ia">Crea el manual de tu empresa con IA</Link>
          <Link href="/es/blog/que-modelo-de-ia-usar">Qué modelo de IA usar en cada tarea</Link>
          <Link href="/es/blog/como-editar-videos-con-claude-code">Cómo editar videos con Claude Code</Link>
        </div>
        <p className="pie-contacto">
          <a href={enlaceWhatsapp()}>WhatsApp {NUMERO_WHATSAPP_VISIBLE}</a>
          <span className="idiomas">
            <b>Español</b>
            <Link href="/en">English</Link>
            <Link href="/de">Deutsch</Link>
          </span>
        </p>
      </div>
    </footer>
  );
}
