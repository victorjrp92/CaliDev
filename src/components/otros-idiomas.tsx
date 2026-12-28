import { useTranslations } from "next-intl";
import { FichaArticulo } from "@/components/blog/ficha-articulo";
import type { BlogPost } from "@/lib/blog";

/**
 * Los artículos que aún no están en el idioma de quien mira.
 *
 * Cada uno lleva su idioma escrito y enlaza a su propia versión localizada, no
 * a la del lector: el texto está en inglés, así que la página que lo envuelve
 * también debe estarlo. Mandar a `/es/blog/...` un artículo inglés es
 * exactamente la mezcla que esta sección viene a deshacer.
 */
export function OtrosIdiomas({ posts }: { posts: BlogPost[] }) {
  const t = useTranslations("blog");

  return (
    <section className="blog-mas">
      <div className="ancho">
        <h2>{t("otros_titulo")}</h2>
        <p>{t("otros_desc")}</p>
        <ul className="fichas">
          {posts.map((p) => (
            <FichaArticulo key={p.slug} post={p} idioma={p.locale} />
          ))}
        </ul>
      </div>
    </section>
  );
}
