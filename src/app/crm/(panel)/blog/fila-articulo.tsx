import Link from "@/app/crm/(panel)/enlace";
import type { ArticuloCrm } from "@/lib/crm/blog/articulos";
import { productoBlog } from "@/lib/crm/blog/productos";
import { fecha } from "@/lib/crm/formato";

/** Un artículo o un tema: el título y por qué vale la pena (cuánta gente lo busca). */
export function FilaArticulo({ a }: { a: ArticuloCrm }) {
  const cuando = a.estado === "publicado" ? `publicado el ${fecha(a.publicado_at)}` : a.escrito_at ? `escrito el ${fecha(a.escrito_at)}` : null;
  return (
    <li>
      <Link href={`/crm/blog/${a.id}`} className="block min-w-0 px-4 py-3 hover:bg-[var(--relleno)]">
        <p className="fuerte break-words">{a.titulo ?? a.tema}</p>
        <p className="nota break-words">
          «{a.palabra}», {a.volumen.toLocaleString("es-CO")} búsquedas al mes · {productoBlog(a.producto)?.nombre ?? a.producto}{cuando && ` · ${cuando}`}
        </p>
      </Link>
    </li>
  );
}
