import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/components/json-ld";
import { Inicio } from "@/components/rutas/inicio";
import { alternatesDe, urlCanonica } from "@/lib/canonica";
import { FICHA_EMPRESA, FICHA_PREGUNTAS } from "@/lib/rutas/datos-google";

/** Los mismos textos para Google que tenía la portada anterior: lo que ya posiciona no se toca. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "es", namespace: "meta.home" });
  return {
    title: t("titulo"),
    description: t("descripcion"),
    alternates: alternatesDe("es", "/"),
    openGraph: {
      title: { absolute: t("og_titulo") },
      description: t("descripcion"),
      type: "website",
      url: urlCanonica("es", "/"),
      images: ["/hero/poster.jpg"],
    },
  };
}

export default function Page() {
  return (
    <>
      <JsonLd data={FICHA_EMPRESA} />
      <JsonLd data={FICHA_PREGUNTAS} />
      <Inicio />
    </>
  );
}
