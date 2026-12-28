import { pedir } from "../lib/api.ts";
import { type Args, bandera, soloBanderas } from "../lib/args.ts";
import { errorUso } from "../lib/errores.ts";
import { type Resultado, tabla } from "../lib/salida.ts";

export const AYUDA = [
  "calidev meta listar [--mes AAAA-MM]           Metas del mes, avance y qué falta",
  "calidev meta reporte [--desde AAAA-MM] [--hasta AAAA-MM]   Qué se cumplió y qué faltó",
].join("\n");

type Meta = { id: number; nombre: string; proceso: string; objetivo: number; actual: number | null; estado: string; indicacion: string; tareas: { estado: string }[] };

type MetaReporte = { nombre: string; proceso: string; objetivo: number; actual: number | null; estado: string; falta: string | null; tareas_hechas: number; tareas_total: number };

export async function meta(sub: string | undefined, a: Args): Promise<Resultado> {
  if (sub === "reporte") {
    soloBanderas(a, ["desde", "hasta"]);
    const { cuerpo } = await pedir<{ meses: { mes: string; metas: MetaReporte[] }[]; total: { cerradas: number; cumplidas: number } }>("/metas/reporte", { consulta: { desde: bandera(a, "desde"), hasta: bandera(a, "hasta") } });
    return {
      datos: cuerpo,
      texto: `${cuerpo.total.cumplidas} de ${cuerpo.total.cerradas} metas cumplidas en meses cerrados\n` + tabla(["MES", "PROCESO", "META", "LOGRADO", "ESTADO", "QUÉ FALTA", "TAREAS"],
        cuerpo.meses.flatMap((m) => m.metas.map((x) => [m.mes, x.proceso, x.nombre, `${x.actual ?? "?"} de ${x.objetivo}`, x.estado, x.falta ?? "nada", `${x.tareas_hechas}/${x.tareas_total}`]))),
    };
  }
  if (sub !== "listar") throw errorUso(`meta: usa listar o reporte.\n${AYUDA}`);
  soloBanderas(a, ["mes"]);
  const { cuerpo } = await pedir<{ mes: string; metas: Meta[] }>("/metas", { consulta: { mes: bandera(a, "mes") } });
  return {
    datos: cuerpo,
    texto: tabla(["ID", "PROCESO", "META", "VA", "ESTADO", "TAREAS", "QUÉ FALTA"],
      cuerpo.metas.map((m) => [m.id, m.proceso, m.nombre, `${m.actual ?? "?"} de ${m.objetivo}`, m.estado, `${m.tareas.filter((t) => t.estado === "hecha").length}/${m.tareas.length}`, m.indicacion])),
  };
}
