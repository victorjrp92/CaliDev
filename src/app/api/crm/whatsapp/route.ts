import { after, NextResponse } from "next/server";
import { atender } from "@/lib/crm/bandeja/asistente";
import { firmaWhatsAppValida, recibirWhatsApp, retoWhatsApp, type AvisoWhatsApp } from "@/lib/crm/bandeja/whatsapp";
import { asegurarEsquema } from "@/lib/crm/esquema";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Meta comprueba la dirección una sola vez, al darla de alta. */
export async function GET(request: Request) {
  const reto = retoWhatsApp(new URL(request.url).searchParams);
  return reto === null ? new Response("No autorizado", { status: 403 }) : new Response(reto);
}

/** Mensajes y estados de entrega. Sin un 200, Meta reintenta: por eso solo se pide repetir si algo no se guardó. */
export async function POST(request: Request) {
  const crudo = await request.text();
  if (!firmaWhatsAppValida(crudo, request.headers.get("x-hub-signature-256"))) {
    return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
  }
  let aviso: AvisoWhatsApp;
  try {
    aviso = JSON.parse(crudo);
  } catch {
    return NextResponse.json({ error: "Cuerpo inválido" }, { status: 400 });
  }
  await asegurarEsquema();
  const { nuevos, repetir } = await recibirWhatsApp(aviso);
  after(async () => {
    for (const r of await Promise.allSettled(nuevos.map((n) => atender(n.conversacionId, n.mensajeId)))) {
      if (r.status === "rejected") console.error("[whatsapp] El asistente falló:", (r.reason as Error).message);
    }
  });
  return repetir ? NextResponse.json({ error: "No se guardó; reintentar" }, { status: 500 }) : NextResponse.json({ ok: true });
}
