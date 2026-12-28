import Link from "next/link";
import Image from "next/image";
import type { ConIdiomaDelSitio } from "@/lib/rutas/idioma";
import { NUMERO_WHATSAPP_VISIBLE, enlaceWhatsapp } from "@/lib/whatsapp";

const TEXTO = {
  es: {
    lema: "Consultoría y software para empresas. Cali, Frankfurt y Sídney.",
    pie: "Pie",
    nosotros: "Nosotros",
    contacto: "Contacto",
    privacidad: "Privacidad",
    delBlog: "Del blog",
    articulos: [
      ["manual-de-tu-empresa-con-ia", "Crea el manual de tu empresa con IA"],
      ["que-modelo-de-ia-usar", "Qué modelo de IA usar en cada tarea"],
      ["como-editar-videos-con-claude-code", "Cómo editar videos con Claude Code"],
    ],
  },
  en: {
    lema: "Consulting and software for businesses. Cali, Frankfurt and Sydney.",
    pie: "Footer",
    nosotros: "About us",
    contacto: "Contact",
    privacidad: "Privacy",
    delBlog: "From the blog",
    articulos: [
      ["claude-ai-business-guide", "What Claude AI can do for your business"],
      ["save-money-custom-software-workflows", "How small businesses save 20+ hours per week"],
      ["geo-optimization-ai-agents", "Why your website needs to be ready for AI agents"],
    ],
  },
  de: {
    lema: "Beratung und Software für Unternehmen. Cali, Frankfurt und Sydney.",
    pie: "Fußzeile",
    nosotros: "Über uns",
    contacto: "Kontakt",
    privacidad: "Datenschutz",
    delBlog: "",
    articulos: [], // Aún no hay artículos en alemán.
  },
};

const IDIOMAS = [
  ["es", "Español"],
  ["en", "English"],
  ["de", "Deutsch"],
];

/** Pie con los productos, el blog, el contacto y los idiomas. */
export function Pie({ idioma, seccion }: ConIdiomaDelSitio) {
  const t = TEXTO[idioma];
  return (
    <footer className="pie">
      <div className="ancho pie-in">
        <p className="pie-marca">
          <Image src="/rutas/logo-blanco.png" width={72} height={36} alt="Cali Dev" />
          <span>{t.lema}</span>
        </p>
        <nav aria-label={t.pie}>
          <Link href="/servinomic">ServiNomic</Link>
          <a href="https://seiricon.com">Seiricon</a>
          <Link href={`/${idioma}/about`}>{t.nosotros}</Link>
          <Link href={`/${idioma}/blog`}>Blog</Link>
          <Link href={`/${idioma}/contact`}>{t.contacto}</Link>
          <Link href={`/${idioma}/privacy`}>{t.privacidad}</Link>
        </nav>
        {t.articulos.length > 0 && (
          <div className="pie-blog">
            <p>{t.delBlog}</p>
            {t.articulos.map(([slug, titulo]) => (
              <Link key={slug} href={`/${idioma}/blog/${slug}`}>{titulo}</Link>
            ))}
          </div>
        )}
        <p className="pie-contacto">
          <a href={enlaceWhatsapp()}>WhatsApp {NUMERO_WHATSAPP_VISIBLE}</a>
          <span className="idiomas">
            {IDIOMAS.map(([clave, nombre]) =>
              clave === idioma ? (
                <b key={clave}>{nombre}</b>
              ) : (
                <Link key={clave} href={`/${clave}${seccion ?? ""}`}>{nombre}</Link>
              ),
            )}
          </span>
        </p>
      </div>
    </footer>
  );
}
