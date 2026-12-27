import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { alternatesDe, urlCanonica } from "@/lib/canonica";
import type { Idioma } from "@/lib/rutas/idioma";

/** Los mismos textos para Google que tenía la portada anterior: lo que ya posiciona no se toca. */
export async function metadatosDePortada(idioma: Idioma): Promise<Metadata> {
  const t = await getTranslations({ locale: idioma, namespace: "meta.home" });
  return {
    title: t("titulo"),
    description: t("descripcion"),
    alternates: alternatesDe(idioma, "/"),
    openGraph: {
      title: { absolute: t("og_titulo") },
      description: t("descripcion"),
      type: "website",
      url: urlCanonica(idioma, "/"),
      images: ["/hero/poster.jpg"],
    },
  };
}
