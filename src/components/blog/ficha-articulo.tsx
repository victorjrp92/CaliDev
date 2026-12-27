import { useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import type { BlogPost } from "@/lib/blog";

/**
 * Un artículo en una lista: dato, título con enlace y descripción.
 *
 * `idioma` solo se pasa cuando el artículo no está en el idioma de quien mira:
 * lleva el idioma escrito y enlaza a su versión, no a la del lector.
 */
export function FichaArticulo({ post, idioma }: { post: BlogPost; idioma?: string }) {
  const t = useTranslations("blog");
  return (
    <li>
      <p className="dato">
        {idioma ? t(`idioma_${idioma}`) : post.category} · {parseInt(post.readingTime)} {t("min_read")}
      </p>
      <h3>
        <Link href={`/blog/${post.slug}`} locale={idioma}>{post.title}</Link>
      </h3>
      <p>{post.description}</p>
    </li>
  );
}
