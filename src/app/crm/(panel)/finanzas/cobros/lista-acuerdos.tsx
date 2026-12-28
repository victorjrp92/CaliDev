import type { Acuerdo } from "@/lib/crm/acuerdos";
import { TarjetaAcuerdo } from "./tarjeta-acuerdo";

/** Los acuerdos de pago, el más reciente primero: una tarjeta por acuerdo. */
export function ListaAcuerdos({ acuerdos }: { acuerdos: Acuerdo[] }) {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      {acuerdos.map((a) => <TarjetaAcuerdo key={a.id} a={a} />)}
    </div>
  );
}
