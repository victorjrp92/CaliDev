import { costoFijoMensual, listarRecurrentes } from "@/lib/crm/recurrentes";
import { plata, paraInputFecha } from "@/lib/crm/formato";
import type { Actor } from "@/lib/crm/actor";
import { Seccion } from "../../seccion";
import { Vacio } from "../../vacio";
import { CifraResumen } from "../cifra-resumen";
import { mesActual } from "../fechas";
import { NuevoRecurrente } from "./nuevo-recurrente";
import { TablaRecurrentes } from "./tabla-recurrentes";

/** «Fijos y suscripciones»: lo que Calidev paga cada mes o cada año, lo que cuesta al mes y el formulario para dar de alta uno. */
export async function VistaFijos({ a, escribir, empresas }: { a: Actor; escribir: boolean; empresas: { id: number; nombre: string }[] }) {
  const [filas, costo] = await Promise.all([listarRecurrentes(a), costoFijoMensual()]);
  const hoy = paraInputFecha(new Date());
  const suscripciones = filas.filter((r) => r.clase === "suscripcion");
  const fijos = filas.filter((r) => r.clase === "fijo");

  return (
    <>
      <div className="flex flex-wrap gap-4">
        <CifraResumen titulo="Cuestan al mes" valor={plata(costo.total_cop)} alerta={!costo.completo}
          nota={costo.completo ? `${costo.cuantos} ${costo.cuantos === 1 ? "activo" : "activos"}` : `${costo.cuantos} ${costo.cuantos === 1 ? "activo" : "activos"} · falta la tasa de hoy: lo que está en otra moneda no suma`} />
        <CifraResumen titulo="Suscripciones" valor={plata(costo.suscripciones_cop)} />
        <CifraResumen titulo="Gastos fijos" valor={plata(costo.fijos_cop)} />
      </div>
      {escribir && <NuevoRecurrente empresas={empresas} mesActual={mesActual()} />}
      {filas.length ? (
        <>
          <Seccion titulo="Suscripciones" cuenta={suscripciones.length}>
            {suscripciones.length ? <TablaRecurrentes filas={suscripciones} hoy={hoy} escribir={escribir} empresas={empresas} /> : <Vacio>No hay suscripciones registradas.</Vacio>}
          </Seccion>
          <Seccion titulo="Gastos fijos" cuenta={fijos.length}>
            {fijos.length ? <TablaRecurrentes filas={fijos} hoy={hoy} escribir={escribir} empresas={empresas} /> : <Vacio>No hay gastos fijos registrados.</Vacio>}
          </Seccion>
        </>
      ) : <Vacio>Todavía no hay fijos ni suscripciones. Registra Vercel, Claude, el dominio… y se apuntan solos cada mes.</Vacio>}
    </>
  );
}
