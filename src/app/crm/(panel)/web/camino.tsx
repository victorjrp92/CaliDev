import type { Cifras } from "@/lib/crm/web/cifras";
import { Seccion } from "../seccion";
import { Barras } from "./barras";

const parte = (n: number, de: number) => (de ? `${Math.round((n / de) * 100)} % del paso anterior` : undefined);

/** Los cuatro pasos hasta reservar, en su orden. Quien llega derecho a la agenda va aparte: no pasó por la página. */
export function Camino({ embudo: e, directas }: Pick<Cifras, "embudo" | "directas">) {
  return (
    <Seccion titulo="Camino a la reserva">
      <Barras vacio="" filas={[
        { clave: "visitas", nombre: "Entraron a la página", valor: e.visitas, texto: String(e.visitas) },
        { clave: "clic", nombre: "Oprimieron reservar", valor: e.clic, texto: String(e.clic), nota: parte(e.clic, e.visitas) },
        { clave: "agenda", nombre: "Abrieron la agenda", valor: e.agenda, texto: String(e.agenda), nota: parte(e.agenda, e.clic) },
        { clave: "reserva", nombre: "Reservaron", valor: e.reserva, texto: String(e.reserva), nota: parte(e.reserva, e.agenda) },
      ]} />
      {directas.visitas > 0 && (
        <p className="nota px-1 text-[13px]">Aparte, <span className="num">{directas.visitas}</span> llegaron derecho a la agenda y <span className="num">{directas.reserva}</span> {directas.reserva === 1 ? "reservó" : "reservaron"}.</p>
      )}
    </Seccion>
  );
}
