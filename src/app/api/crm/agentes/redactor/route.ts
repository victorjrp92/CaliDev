import { NextResponse } from "next/server";
import { redactarBlog } from "@/lib/crm/agentes/redactor";
import { asegurarEsquema } from "@/lib/crm/esquema";

/**
 * El agente redactor, lunes y jueves a las 5 a. m. de Colombia (vercel.json).
 * Escribir un artículo tarda más que un correo: por eso pide cinco minutos.
 * Deja un borrador; no publica nada.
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
    return NextResponse.json(await redactarBlog());
  } catch (e) {
    console.error("CRM redactor:", e);
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}
