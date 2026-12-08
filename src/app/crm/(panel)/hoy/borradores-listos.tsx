import type { Borrador } from "@/lib/crm/borradores";
import { FilaBorrador } from "./fila-borrador";

/** Correos que el agente de seguimiento dejó escritos: una persona los revisa y los envía (o los descarta). */
export function BorradoresListos({ borradores, puedeEnviar, puedeDescartar }: { borradores: Borrador[]; puedeEnviar: boolean; puedeDescartar: boolean }) {
  return (
    <>
      <h3 className="subgrupo"><span>Borradores listos</span><span className="num">{borradores.length}</span></h3>
      {borradores.slice(0, 8).map((b) => <FilaBorrador key={b.id} b={b} puedeEnviar={puedeEnviar} puedeDescartar={puedeDescartar} />)}
    </>
  );
}
