import { NextResponse } from "next/server";
import { prospectar } from "@/lib/crm/agentes/prospeccion";
import { asegurarEsquema } from "@/lib/crm/esquema";

/**
 * El agente de prospección, cada hora de 11 p. m. a 6 a. m. de Colombia (vercel.json):
 * en una sola corrida no cabe lo que consumen dos vendedores al día.
 * Va aparte de `/api/crm/agentes` porque leer webs y escribir correos gasta casi
 * todo el minuto que dura una función. Deja empresas calificadas y correos escritos; no envía ninguno.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    await asegurarEsquema();
    return NextResponse.json(await prospectar());
  } catch (e) {
    console.error("CRM prospección:", e);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
