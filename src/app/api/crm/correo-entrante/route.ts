import { NextResponse } from "next/server";
import { asegurarEsquema } from "@/lib/crm/esquema";
import { recibirCorreo } from "@/lib/crm/mensajes";
import { firmaValida } from "@/lib/crm/resend";

/**
 * Webhook de Resend `email.received` (respuestas a r+<hilo>@ el subdominio de
 * respuestas). Sin firma válida (RESEND_WEBHOOK_SECRET) no se toca nada. Un
 * error interno responde 500 para que Resend reintente; repetir no duplica.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const crudo = await request.text();
  const ok = firmaValida(process.env.RESEND_WEBHOOK_SECRET ?? "", {
    id: request.headers.get("svix-id"),
    timestamp: request.headers.get("svix-timestamp"),
    firma: request.headers.get("svix-signature"),
  }, crudo);
  if (!ok) return NextResponse.json({ error: "Firma inválida" }, { status: 401 });
  try {
    await asegurarEsquema();
    return NextResponse.json(await recibirCorreo(JSON.parse(crudo)));
  } catch (e) {
    console.error("CRM correo entrante:", e);
    return NextResponse.json({ error: "No se guardó; reintentar" }, { status: 500 });
  }
}
