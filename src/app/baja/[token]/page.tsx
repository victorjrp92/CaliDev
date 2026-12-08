import { notFound } from "next/navigation";
import { sql } from "@/lib/db";
import { asegurarEsquema } from "@/lib/crm/esquema";
import { personaDeToken } from "@/lib/crm/mensajes";

export const dynamic = "force-dynamic";

/**
 * calidev.dev/baja/<token>, el enlace del pie de cada correo comercial. Abrir
 * la página no da de baja (los antivirus del correo abren los enlaces): hace
 * falta tocar el botón. La baja de un clic del cliente de correo va por POST
 * a /api/crm/baja.
 */
export default async function Baja({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ hecho?: string }> }) {
  const { token } = await params;
  const id = personaDeToken(token);
  if (!id) notFound();
  await asegurarEsquema();
  const p = (await sql<{ baja_comercial_at: string | null }>`SELECT baja_comercial_at FROM crm_personas WHERE id = ${id}`).rows[0];
  if (!p) notFound();
  const hecho = Boolean(p.baja_comercial_at) || (await searchParams).hecho === "1";
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-[520px] flex-col justify-center gap-5 px-5 py-12">
      <p className="mono text-[13px] text-[var(--verde)]">Calidev</p>
      {hecho ? (
        <>
          <h1 className="text-[26px] font-extrabold leading-tight">Listo, no te escribiremos más.</h1>
          <p className="text-[16px] leading-relaxed">Quedaste fuera de los correos comerciales de Calidev. Si eres cliente, los avisos de tu servicio siguen llegando.</p>
        </>
      ) : (
        <>
          <h1 className="text-[26px] font-extrabold leading-tight">¿Dejar de recibir correos de Calidev?</h1>
          <p className="text-[16px] leading-relaxed">No te volveremos a escribir para ofrecerte nada. Si eres cliente, los avisos de tu servicio siguen llegando.</p>
          <form action="/api/crm/baja" method="post">
            <input type="hidden" name="t" value={token} />
            <button type="submit" className="rounded-xl bg-[var(--tinta)] px-5 py-3 text-[15px] font-bold text-[var(--hueso)]">Sí, darme de baja</button>
          </form>
        </>
      )}
    </main>
  );
}
