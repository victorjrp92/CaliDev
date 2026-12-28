import { api, requerir } from "@/lib/crm/guardia";
import { consulta, ok } from "@/lib/crm/http";
import { mesActual } from "@/lib/crm/metas";
import { reporteCsv, reporteMetas } from "@/lib/crm/metas-reporte";

/** JSON, o CSV para Excel con `?formato=csv`. */
export const GET = api(async (request) => {
  const a = await requerir(request, "tareas:leer");
  const q = consulta(request);
  const hasta = q.texto("hasta") ?? mesActual();
  const r = await reporteMetas(a, q.texto("desde") ?? hasta, hasta);
  if (q.texto("formato") !== "csv") return ok(r);
  const { nombre, csv } = reporteCsv(r);
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${nombre}"`, "Cache-Control": "no-store" } });
});
