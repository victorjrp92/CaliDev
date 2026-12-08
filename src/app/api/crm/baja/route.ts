import { NextResponse } from "next/server";
import { asegurarEsquema } from "@/lib/crm/esquema";
import { marcarBaja, personaDeToken } from "@/lib/crm/mensajes";

/**
 * Baja de un clic (List-Unsubscribe-Post del correo) y el botón de /baja/[token].
 * El token lleva la firma: no se puede dar de baja a otra persona cambiando el número.
 */
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const url = new URL(request.url);
  let token = url.searchParams.get("t");
  if (!token) {
    const f = await request.formData().catch(() => null);
    token = typeof f?.get("t") === "string" ? (f.get("t") as string) : null;
  }
  const id = token ? personaDeToken(token) : null;
  if (!id) return NextResponse.json({ error: "Enlace de baja inválido" }, { status: 400 });
  await asegurarEsquema();
  await marcarBaja(null, id, "comercial", "enlace de baja del correo");
  if (url.searchParams.get("t")) return new NextResponse(null, { status: 200 });
  return NextResponse.redirect(new URL(`/baja/${encodeURIComponent(token!)}?hecho=1`, url.origin), 303);
}
