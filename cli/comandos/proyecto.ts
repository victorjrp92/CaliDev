import { pedir } from "../lib/api.ts";
import { type Args, bandera, banderaReq, id, posReq, soloBanderas } from "../lib/args.ts";
import { errorUso } from "../lib/errores.ts";
import { type Resultado, dia, ficha, fechaHora, tabla, titulo } from "../lib/salida.ts";

export const AYUDA = [
  "calidev proyecto listar [--estado arranque|activo|pausado|cerrado|todos]   Sin --estado, los que no están cerrados",
  "calidev proyecto ver <id>   Ficha del cliente, su arranque y sus incidencias",
  'calidev proyecto crear "<nombre>" [--plantilla servinomic|seirilegal] [--responsable ID] [--url https://…] [--notas T]',
  'calidev proyecto incidencia <id> "<título>" [--tipo incidencia|soporte|deploy] [--severidad baja|media|alta] [--detalle T]',
  'calidev proyecto resolver <incidencia> --resolucion "<qué se hizo>"',
].join("\n");

type Arranque = { id: number; producto: string; porcentaje: number; enviado_at: string | null };
type Proyecto = {
  id: number; nombre: string; estado: string; empresa: string | null; persona: string | null; producto: string | null;
  responsable: string | null; instancia_url: string | null; notas: string | null; created_at: string;
  incidencias_abiertas: number; arranque: Arranque | null;
};
type Incidencia = {
  id: number; tipo: string; titulo: string; severidad: string; estado: string; asignada: string | null;
  resolucion: string | null; created_at: string;
};

const avance = (a: Arranque | null) => (!a ? "sin formulario" : a.enviado_at ? `enviado ${dia(a.enviado_at)}` : `${a.porcentaje}%`);
const lineaIncidencia = (i: Incidencia) =>
  `#${i.id} ${i.tipo}${i.tipo === "deploy" ? "" : ` · ${i.severidad} · ${i.estado}`} · ${i.titulo} · ${fechaHora(i.created_at)}`;

export async function proyecto(sub: string | undefined, a: Args): Promise<Resultado> {
  const idem = bandera(a, "idempotency-key");

  if (sub === "listar") {
    soloBanderas(a, ["estado"]);
    const { cuerpo } = await pedir<{ proyectos: Proyecto[] }>("/proyectos", { consulta: { estado: bandera(a, "estado") } });
    return {
      datos: cuerpo,
      texto: tabla(["ID", "CLIENTE", "ESTADO", "PRODUCTO", "RESPONSABLE", "ARRANQUE", "ABIERTAS"],
        cuerpo.proyectos.map((p) => [p.id, p.nombre, p.estado, p.producto, p.responsable, avance(p.arranque), p.incidencias_abiertas])),
    };
  }

  if (sub === "ver") {
    soloBanderas(a, []);
    const n = id(posReq(a, 0, "id"));
    const { cuerpo } = await pedir<{ proyecto: Proyecto; incidencias: Incidencia[] }>(`/proyectos/${n}`);
    const p = cuerpo.proyecto;
    return {
      datos: cuerpo,
      texto: [
        ficha([["Cliente", `#${p.id} ${p.nombre}`], ["Estado", p.estado], ["Empresa", p.empresa], ["Contacto", p.persona], ["Producto", p.producto],
          ["Responsable", p.responsable], ["Sistema", p.instancia_url], ["Arranque", avance(p.arranque)], ["Desde", dia(p.created_at)], ["Notas", p.notas]]),
        titulo(`Incidencias (${cuerpo.incidencias.length})`),
        cuerpo.incidencias.length ? cuerpo.incidencias.map(lineaIncidencia).join("\n") : "Nada registrado.",
      ].join("\n"),
    };
  }

  if (sub === "crear") {
    soloBanderas(a, ["plantilla", "responsable", "url", "notas"]);
    const responsable = bandera(a, "responsable");
    const { cuerpo } = await pedir<{ proyecto: Proyecto }>("/proyectos", {
      cuerpo: {
        nombre: posReq(a, 0, "nombre"), plantilla: bandera(a, "plantilla"), responsable_id: responsable ? id(responsable, "responsable") : undefined,
        instancia_url: bandera(a, "url"), notas: bandera(a, "notas"),
      },
      idempotencia: idem,
    });
    const p = cuerpo.proyecto;
    return { datos: cuerpo, texto: `Creado #${p.id} ${p.nombre} · ${p.estado} · arranque: ${avance(p.arranque)}` };
  }

  if (sub === "incidencia") {
    soloBanderas(a, ["tipo", "severidad", "detalle"]);
    const n = id(posReq(a, 0, "id"));
    const { cuerpo } = await pedir<{ incidencia: Incidencia }>(`/proyectos/${n}/incidencias`, {
      cuerpo: { titulo: posReq(a, 1, "título"), tipo: bandera(a, "tipo"), severidad: bandera(a, "severidad"), detalle: bandera(a, "detalle") },
      idempotencia: idem,
    });
    return { datos: cuerpo, texto: `Registrada ${lineaIncidencia(cuerpo.incidencia)}` };
  }

  if (sub === "resolver") {
    soloBanderas(a, ["resolucion"]);
    const n = id(posReq(a, 0, "incidencia"));
    const { cuerpo } = await pedir<{ incidencia: Incidencia }>(`/incidencias/${n}`, {
      metodo: "PATCH", cuerpo: { estado: "resuelta", resolucion: banderaReq(a, "resolucion") }, idempotencia: idem,
    });
    return { datos: cuerpo, texto: `Resuelta ${lineaIncidencia(cuerpo.incidencia)}` };
  }

  throw errorUso(`proyecto: usa listar, ver, crear, incidencia o resolver.\n${AYUDA}`);
}
