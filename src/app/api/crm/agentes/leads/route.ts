import { NextResponse } from "next/server";
import { asegurarEsquema } from "@/lib/crm/esquema";
import { repartirLeads } from "@/lib/crm/prospeccion/reparto";

/** Reparte empresas entre los vendedores y mueve las vencidas, cada hora de 7 a. m. a 6 p. m. de Colombia (vercel.json). */
export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    await asegurarEsquema();
    return NextResponse.json(await repartirLeads());
  } catch (e) {
    console.error("CRM reparto:", e);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
