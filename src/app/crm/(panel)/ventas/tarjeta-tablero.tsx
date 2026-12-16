import Link from "@/app/crm/(panel)/enlace";
import type { Tarjeta } from "@/lib/crm/tablero";
import { BarraUso } from "./barra-uso";
import { textoDias } from "./texto-dias";

/** Una persona en el tablero: abre su caso en el panel lateral sin salir del tablero. */
export function TarjetaTablero({ t, href, abierta }: { t: Tarjeta; href: string; abierta: boolean }) {
  return (
    <Link href={href} scroll={false} className="tarjeta" aria-current={abierta ? "true" : undefined}>
      <span className="tarjeta-cabeza">
        <span className="fuerte tarjeta-titulo" title={t.titulo}>{t.titulo}</span>
        <span className="dias" data-frio={t.frio}>{textoDias(t)}</span>
      </span>
      {t.detalle && <span className="nota truncate">{t.detalle}</span>}
      {t.etiquetas.length > 0 && (
        <span className="flex flex-wrap gap-1.5">
          {t.etiquetas.map((e) => <span key={e.texto} className="chip" data-tono={e.tono}>{e.texto}</span>)}
        </span>
      )}
      {t.uso7 && <BarraUso uso7={t.uso7} />}
    </Link>
  );
}
