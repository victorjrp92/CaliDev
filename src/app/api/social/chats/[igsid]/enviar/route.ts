import { NextResponse } from "next/server";
import { sql } from "@/lib/db";
import { mensajesDe } from "@/lib/social/consultas";
import { enlaceTarjeta, landingPermitida } from "@/lib/social/enlaces";
import { enviarTarjeta, enviarTexto } from "@/lib/social/instagram";
import { redactar } from "@/lib/social/redactor";
import { responderChat } from "@/lib/social/responder";
import { sinSesion } from "@/lib/social/sesion";
import { TEXTOS_INICIALES } from "@/lib/social/textos";
import type { Textos } from "@/lib/social/tipos";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

/**
 * Victor responde desde el panel: sale en ese momento desde @calidevdev.
 * { texto, tarjeta?: boolean }  · { borrador: true } devuelve un borrador de la IA.
 * Si la ventana de 24 h está cerrada, Meta lo rechazaría: se avisa antes.
 */
export async function POST(peticion: Request, { params }: { params: Promise<{ igsid: string }> }) {
  const no = await sinSesion();
  if (no) return no;
  const { igsid } = await params;
  const b = await peticion.json().catch(() => ({}));
  const { rows } = await sql`
    SELECT s.*, a.landing_url, a.textos, a.contexto FROM social_personas s
    LEFT JOIN social_automatizaciones a ON a.media_id = s.media_id WHERE s.igsid = ${igsid}`;
  const p = rows[0];

  if (b.borrador === true) {
    const { mensajes } = await mensajesDe(igsid);
    const ultimo = [...mensajes].reverse().find((m) => !m.nuestro)?.texto ?? "";
    const texto = await redactar(ultimo, "responder su mensaje directo con amabilidad y ayudarle", p?.contexto);
    return NextResponse.json({ borrador: texto });
  }
  const texto = typeof b.texto === "string" ? b.texto.trim().slice(0, 1000) : "";
  if (!texto && !b.tarjeta) return NextResponse.json({ error: "Mensaje vacío" }, { status: 400 });
  const landing: string | null = p?.landing_url ?? null;
  if (b.tarjeta && (!landing || !landingPermitida(landing) || !p?.codigo)) {
    return NextResponse.json({ error: "Esta persona no tiene una landing asociada para la tarjeta." }, { status: 400 });
  }

  const fallo = await responderChat(igsid, texto || "[tarjeta]", async () => {
    if (texto) await enviarTexto(igsid, texto);
    if (b.tarjeta) {
      const t: Textos = { ...TEXTOS_INICIALES, ...(p.textos ?? {}) };
      await enviarTarjeta(igsid, { ...t.tarjetaSi, url: enlaceTarjeta(landing!, p.codigo, `ig-${p.media_id}`) });
    }
  });
  return fallo ? NextResponse.json({ error: fallo.error }, { status: fallo.estado }) : NextResponse.json({ ok: true });
}
