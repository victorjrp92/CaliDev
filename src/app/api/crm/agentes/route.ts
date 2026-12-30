import { NextResponse } from "next/server";
import { proponerRecordatorios } from "@/lib/crm/agentes/cobros";
import { correrFlujos } from "@/lib/crm/agentes/flujos";
import { prepararDiagnosticos } from "@/lib/crm/agentes/preparacion";
import { asegurarEsquema } from "@/lib/crm/esquema";
import { revisarAcuerdos } from "@/lib/crm/acuerdos";
import { diaColombia } from "@/lib/crm/agenda";
import { ponerComisionesAlDia } from "@/lib/crm/comisiones";
import { ponerAlDia } from "@/lib/crm/recurrentes";
import { sincronizarSiToca } from "@/lib/crm/sincronizar";
import { borrarSales } from "@/lib/crm/web/registro";

/**
 * Tarea programada de Vercel (vercel.json → crons), una vez al día a las 7 a. m.
 * de Colombia (12:00 UTC): el agente de preparación escribe el brief de los
 * diagnósticos de las próximas 36 h y el de cobros propone recordatorios de
 * mora (que esperan en Aprobaciones; aquí no sale ningún correo). También
 * apunta los gastos fijos y suscripciones cuyo día llegó y revisa los
 * acuerdos de pago: aplica los firmados y caduca los de más de 7 días (7-dic-2026),
 * y pone al día las comisiones del vendedor (pacta las que faltan, libera las pagadas).
 * Al final, los flujos que Victor aprobó (ola 4, 8-dic-2026): borradores de
 * seguimiento, adopción, novedades y blog, con un cupo de correos por corrida.
 * Y borra la clave de ayer de la medición web, como promete la política de privacidad.
 *
 * Primero trae a Ventas los leads que entraron por Instagram, la agenda y el
 * formulario: antes solo llegaban cuando alguien abría el panel (27-dic-2026).
 *
 * Vercel la llama con `Authorization: Bearer <CRON_SECRET>`. Un agente que
 * falla no impide que corra el otro; la respuesta dice qué pasó con cada uno.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function correr<T>(f: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await f();
  } catch (e) {
    console.error("CRM agentes:", e);
    return { error: (e as Error).message };
  }
}

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  await asegurarEsquema();
  const leads = await correr(() => sincronizarSiToca(null));
  const preparacion = await correr(() => prepararDiagnosticos());
  const cobros = await correr(() => proponerRecordatorios());
  const gastosFijos = await correr(() => ponerAlDia());
  const acuerdos = await correr(() => revisarAcuerdos());
  const comisiones = await correr(() => ponerComisionesAlDia());
  const flujos = await correr(() => correrFlujos());
  const claveWeb = await correr(async () => (await borrarSales(diaColombia(null).dia)).rowCount);
  return NextResponse.json({ leads, preparacion, cobros, gastosFijos, acuerdos, comisiones, flujos, claveWeb });
}
