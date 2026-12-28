"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/routing";
import type { BlogPost } from "@/lib/blog";

/**
 * Listado del blog: una línea con una parada por artículo.
 *
 * El más reciente lleva el título más grande: en un blog con pocos artículos,
 * tratarlos todos igual hace que ninguno destaque y que la página parezca un
 * archivo en vez de una portada.
 */
export function BlogList({ posts, categories }: { posts: BlogPost[]; categories: string[] }) {
  const t = useTranslations("blog");
  const locale = useLocale();
  const [filtro, setFiltro] = useState<string | null>(null);

  const visibles = filtro ? posts.filter((p) => p.category === filtro) : posts;

  // La fecha viene sin hora, o sea en UTC: sin fijarla, en América salía el día anterior.
  const fecha = (iso: string) =>
    new Date(iso).toLocaleDateString(locale, { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

  return (
    <>
      {categories.length > 1 && (
        <div className="filtros">
          {[null, ...categories].map((c) => (
            <button key={c} type="button" onClick={() => setFiltro(c)} aria-pressed={filtro === c}>
              {c ?? t("filter_all")}
            </button>
          ))}
        </div>
      )}

      <ul className="blog-linea">
        {visibles.map((p) => (
          <li key={p.slug}>
            <p className="dato">
              {p.category} · {fecha(p.date)} · {parseInt(p.readingTime)} {t("min_read")}
            </p>
            <h2>
              <Link href={`/blog/${p.slug}`}>{p.title}</Link>
            </h2>
            <p>{p.description}</p>
          </li>
        ))}
      </ul>
    </>
  );
}
