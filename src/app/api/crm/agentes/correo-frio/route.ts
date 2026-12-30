import { NextResponse } from "next/server";
import { correoFrio } from "@/lib/crm/agentes/correo-frio";
import { asegurarEsquema } from "@/lib/crm/esquema";

/** Cada 15 minutos en horario hábil: lee las respuestas del buzón y envía, como mucho, un correo. */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  try {
    await asegurarEsquema();
    return NextResponse.json(await correoFrio());
  } catch (e) {
    console.error("CRM correo en frío:", e);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
