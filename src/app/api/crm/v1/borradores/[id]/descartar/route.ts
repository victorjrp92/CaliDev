import { api, idempotente, requerir } from "@/lib/crm/guardia";
import { descartarBorrador } from "@/lib/crm/borradores";
import { idDe } from "@/lib/crm/http";

type P = { id: string };

export const POST = api<P>(async (request, ctx) => {
  const a = await requerir(request, "ventas:escribir");
  const id = idDe((await ctx.params).id);
  return idempotente(a, request, async () => {
    await descartarBorrador(a, id);
    return { estado: 200, cuerpo: { borrador_id: id, estado: "descartado" } };
  });
});
