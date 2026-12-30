import { NextResponse } from "next/server";
import { informeWeb } from "@/lib/crm/agentes/web";
import { asegurarEsquema } from "@/lib/crm/esquema";

/**
 * El informe de la página web, los lunes a las 6 a. m. de Colombia (vercel.json).
 * Corre otra vez a las 7: si todo salió bien no hace nada, y si algo de afuera
 * falló reintenta solo eso. Preguntar a las IA tarda: por eso pide cinco minutos.
 */
export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function GET(request: Request) {
  const secreto = process.env.CRON_SECRET;
  if (!secreto || request.headers.get("authorization") !== `Bearer ${secreto}`) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }
  try {
    await asegurarEsquema();
    return NextResponse.json(await informeWeb());
  } catch (e) {
    console.error("CRM página web:", e);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
