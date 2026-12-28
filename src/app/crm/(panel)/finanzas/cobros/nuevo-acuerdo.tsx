"use client";

import Link from "@/app/crm/(panel)/enlace";
import { useId, useState } from "react";
import type { Acuerdo } from "@/lib/crm/acuerdos";
import type { ResultadoEnvio } from "@/lib/crm/contratos";
import { paraInputFecha, plata } from "@/lib/crm/formato";
import { llamar } from "@/lib/crm/llamar";
import { useAccion } from "@/lib/crm/use-accion";
import { Campo } from "../../campo";
import { numeroDe } from "../constantes";
import { fechaDia } from "../fechas";
import { CompartirEnlace } from "./compartir-enlace";
import {
  armarPlan, calcularAcuerdo, type ClienteAcuerdo, DIAS_PRIMERA_CUOTA, errorDelPlan, MAX_CUOTAS, type ModoRecargo, seleccionInicial, sumar, sumarDias, type CuotaEditable,
} from "./plan-cuotas";

type Estado = { empresa: string; sel: number[]; modo: ModoRecargo; recargo: string; n: string; primera: string; plan: CuotaEditable[]; motivo: string; enviar: boolean };
type Hecho = { acuerdo: Acuerdo; envio: ResultadoEnvio | null; aviso: string | null };

/** Lo que cambia el reparto: si se toca alguno de estos campos, el plan se arma de nuevo. */
const REPARTE: (keyof Estado)[] = ["empresa", "sel", "modo", "recargo", "n", "primera"];

function inicial(clientes: ClienteAcuerdo[], empresaId: number | null): Estado {
  const cliente = clientes.find((c) => c.empresa_id === empresaId) ?? null;
  const base: Estado = { empresa: cliente ? String(cliente.empresa_id) : "", sel: seleccionInicial(cliente), modo: "ninguno", recargo: "", n: "3", primera: sumarDias(paraInputFecha(new Date()), DIAS_PRIMERA_CUOTA), plan: [], motivo: "", enviar: !!cliente?.correo };
  return { ...base, plan: planDe(clientes, base) };
}

function planDe(clientes: ClienteAcuerdo[], f: Estado): CuotaEditable[] {
  const x = calcularAcuerdo(clientes, f);
  return x.n && x.marcadas.length && x.total > 0 ? armarPlan(x.total, x.n, f.primera, x.moneda) : [];
}

/** Acuerdo de pago: se eligen las cuotas pendientes de un cliente, se arma el plan nuevo (con recargo opcional) y el cliente lo firma en línea. */
export function NuevoAcuerdo({ clientes, empresaId = null, abierto = false }: { clientes: ClienteAcuerdo[]; empresaId?: number | null; abierto?: boolean }) {
  const [f, setF] = useState<Estado>(() => inicial(clientes, empresaId));
  const [clave, setClave] = useState(() => crypto.randomUUID());
  const [hecho, setHecho] = useState<Hecho | null>(null);
  const { enviando, error, setError, correr } = useAccion();
  const nombreRecargo = useId();
  const hoy = paraInputFecha(new Date());
  const { cliente, marcadas, moneda, pendiente, recargo, total, n } = calcularAcuerdo(clientes, f);

  function cambiar(p: Partial<Estado>) {
    setHecho(null);
    setError(null);
    const sig = { ...f, ...p };
    if (REPARTE.some((k) => k in p)) sig.plan = planDe(clientes, sig);
    setF(sig);
  }
  function elegirCliente(id: string) {
    const c = clientes.find((x) => String(x.empresa_id) === id);
    cambiar({ empresa: id, sel: seleccionInicial(c), enviar: !!c?.correo });
  }
  const marcar = (id: number, on: boolean) => cambiar({ sel: on ? [...f.sel, id] : f.sel.filter((x) => x !== id) });
  const ponFila = (i: number, p: Partial<CuotaEditable>) => cambiar({ plan: f.plan.map((c, j) => (j === i ? { ...c, ...p } : c)) });

  const suma = sumar(f.plan.map((c) => numeroDe(c.valor) ?? 0));
  const xr = numeroDe(f.recargo);
  const errorRecargo = f.modo === "ninguno" || !f.recargo.trim() ? null : xr === null ? "El recargo es un número mayor que cero, sin puntos de miles." : f.modo === "pct" && xr > 100 ? "El porcentaje va de 0 a 100." : null;
  const problema = !marcadas.length ? "Marca al menos una cuota." : errorRecargo ?? (n === null ? `El número de cuotas va de 1 a ${MAX_CUOTAS}.` : errorDelPlan(f.plan, hoy, total));
  const cuadra = Math.abs(suma - total) <= 0.009;
  const otraMoneda = !!cliente && marcadas.length > 0 && cliente.cobros.some((c) => c.moneda !== moneda);

  async function crear(ev: React.FormEvent) {
    ev.preventDefault();
    if (problema) return setError(problema);
    if (!f.motivo.trim()) return setError("Escribe el motivo: queda en el documento que firma el cliente.");
    const cuerpo: Record<string, unknown> = {
      cobro_ids: marcadas.map((c) => c.id),
      cuotas: f.plan.map((c) => ({ valor: numeroDe(c.valor), vence: c.vence })),
      motivo: f.motivo.trim(),
    };
    if (recargo > 0) {
      if (f.modo === "pct") cuerpo.recargo_pct = numeroDe(f.recargo);
      else cuerpo.recargo = recargo;
    }
    // El enlace va al correo que se ve en el formulario, no al que el servidor elegiría por su cuenta.
    if (f.enviar && cliente?.correo) cuerpo.correo = cliente.correo;
    else cuerpo.enviar = false;
    const r = await correr(() => llamar<Hecho>("POST", "/acuerdos", cuerpo, { clave }));
    if (r) {
      setHecho(r);
      setF(inicial(clientes, null));
      setClave(crypto.randomUUID());
    }
  }

  return (
    <details open={abierto} className="bloque group px-4 py-3">
      <summary className="cursor-pointer select-none font-semibold text-[var(--acento-texto)]">Nuevo acuerdo de pago</summary>
      {hecho && (
        <div role="status" className="mt-4 flex min-w-0 flex-col gap-2 rounded-[10px] bg-[var(--ok-fondo)] px-4 py-3 text-[14px]">
          <p className="fuerte">{`Acuerdo N.º ${hecho.acuerdo.id} creado. Vale hasta el ${fechaDia(hecho.acuerdo.vence_firma)}.`}</p>
          {hecho.envio?.estado === "enviado" && <p>{`Se lo mandamos a ${hecho.envio.correo}.`}</p>}
          {hecho.envio?.estado === "pendiente" && (
            <p>El correo no salió todavía: quedó en <Link href="/crm/aprobaciones" className="font-semibold">Aprobaciones</Link> esperando que alguien lo apruebe.</p>
          )}
          {hecho.aviso && <p className="text-[var(--aviso)]">{hecho.aviso}</p>}
          {hecho.acuerdo.enlace && <CompartirEnlace acuerdoId={hecho.acuerdo.id} enlace={hecho.acuerdo.enlace} persona={hecho.acuerdo.persona} />}
        </div>
      )}
      <form onSubmit={crear} className="mt-4 grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Cliente" className="sm:col-span-2">
          <select required value={f.empresa} onChange={(e) => elegirCliente(e.target.value)} className="campo">
            <option value="">Elige el cliente</option>
            {clientes.map((c) => <option key={c.empresa_id} value={c.empresa_id}>{c.empresa}</option>)}
          </select>
        </Campo>

        {cliente && (
          <>
            <fieldset className="flex min-w-0 flex-col gap-2 sm:col-span-2">
              <legend className="mb-1 text-[13px] font-medium text-[var(--texto-2)]">Cuotas a renegociar</legend>
              {cliente.cobros.map((c) => {
                const on = f.sel.includes(c.id);
                const bloqueada = !on && marcadas.length > 0 && c.moneda !== moneda;
                return (
                  <label key={c.id} className={`flex min-w-0 items-start gap-3 ${bloqueada ? "opacity-55" : ""}`}>
                    <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--acento)]" checked={on} disabled={bloqueada} onChange={(e) => marcar(c.id, e.target.checked)} />
                    <span className="min-w-0 text-[14px]">
                      <span className="block break-words">{c.descripcion}</span>
                      <span className="nota block">{`${plata(c.valor, c.moneda)} · vence ${fechaDia(c.vence_at)}`}</span>
                    </span>
                  </label>
                );
              })}
              {otraMoneda && <p className="nota">Las cuotas en otra moneda no se mezclan: para cambiar de moneda, desmarca todas.</p>}
              <p className="fuerte num">{`Pendiente: ${plata(pendiente, moneda)}`}</p>
            </fieldset>

            <fieldset className="flex min-w-0 flex-col gap-2 sm:col-span-2">
              <legend className="mb-1 text-[13px] font-medium text-[var(--texto-2)]">Recargo</legend>
              <div className="flex flex-wrap gap-x-5 gap-y-2 text-[14px]">
                {([["ninguno", "Sin recargo"], ["valor", "Valor"], ["pct", "Porcentaje"]] as const).map(([v, t]) => (
                  <label key={v} className="flex items-center gap-2">
                    <input type="radio" name={nombreRecargo} className="h-5 w-5 accent-[var(--acento)]" checked={f.modo === v} onChange={() => cambiar({ modo: v })} />
                    {t}
                  </label>
                ))}
              </div>
              {f.modo !== "ninguno" && (
                <Campo etiqueta={f.modo === "pct" ? "Porcentaje sobre lo pendiente (0 a 100)" : `Valor del recargo (${moneda})`}>
                  <input inputMode="decimal" value={f.recargo} onChange={(e) => cambiar({ recargo: e.target.value })} className="campo num" placeholder={f.modo === "pct" ? "5" : "50000"} />
                </Campo>
              )}
              {recargo > 0 && <p className="nota num">{`Recargo: ${plata(recargo, moneda)} · Total: ${plata(total, moneda)}`}</p>}
            </fieldset>

            <Campo etiqueta="Número de cuotas" ayuda={`De 1 a ${MAX_CUOTAS}.`}>
              <input type="number" required min={1} max={MAX_CUOTAS} step={1} inputMode="numeric" value={f.n} onChange={(e) => cambiar({ n: e.target.value })} className="campo num" />
            </Campo>
            <Campo etiqueta="Primera cuota vence" ayuda="Las demás caen el mismo día de los meses siguientes.">
              <input type="date" required min={hoy} value={f.primera} onChange={(e) => cambiar({ primera: e.target.value })} className="campo" />
            </Campo>

            {f.plan.length > 0 && (
              <div className="flex min-w-0 flex-col gap-3 sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[13px] font-medium text-[var(--texto-2)]">Plan de cuotas</p>
                  <button type="button" className="boton-chico" onClick={() => cambiar({ plan: planDe(clientes, f) })}>Repartir de nuevo</button>
                </div>
                {f.plan.map((c, i) => (
                  <div key={i} className="grid min-w-0 grid-cols-2 gap-x-3 gap-y-1">
                    <p className="nota col-span-2">{`Cuota ${i + 1} de ${f.plan.length}`}</p>
                    <input aria-label={`Valor de la cuota ${i + 1}`} inputMode="decimal" value={c.valor} onChange={(e) => ponFila(i, { valor: e.target.value })} className="campo num min-w-0" />
                    <input aria-label={`Fecha de la cuota ${i + 1}`} type="date" min={hoy} value={c.vence} onChange={(e) => ponFila(i, { vence: e.target.value })} className="campo min-w-0" />
                  </div>
                ))}
                <p className={`num text-[14px] font-semibold ${cuadra ? "text-[var(--ok)]" : "text-[var(--peligro)]"}`}>{`Las cuotas suman ${plata(suma, moneda)} de ${plata(total, moneda)}`}</p>
                {problema && <p role="alert" className="text-[13px] text-[var(--peligro)]">{problema}</p>}
              </div>
            )}

            <Campo etiqueta="Motivo" ayuda="Queda escrito en el documento que firma el cliente." className="sm:col-span-2">
              <textarea required maxLength={500} value={f.motivo} onChange={(e) => cambiar({ motivo: e.target.value })} className="campo" />
            </Campo>

            {cliente.correo ? (
              <label className="flex min-w-0 items-start gap-3 text-[14px] sm:col-span-2">
                <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--acento)]" checked={f.enviar} onChange={(e) => cambiar({ enviar: e.target.checked })} />
                <span className="min-w-0 break-words">{`Mandar el enlace por correo a ${cliente.correo}`}</span>
              </label>
            ) : (
              <p className="nota sm:col-span-2">No tiene correo: al crear el acuerdo copia el enlace y mándalo por WhatsApp.</p>
            )}
          </>
        )}

        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <button type="submit" disabled={enviando || !cliente || !!problema} className="boton-principal">{enviando ? "Creando…" : "Crear acuerdo"}</button>
          {error && <p role="alert" className="text-[14px] text-[var(--peligro)]">{error}</p>}
        </div>
      </form>
    </details>
  );
}
