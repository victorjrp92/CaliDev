import { pedir } from "../lib/api.ts";
import { type Args, bandera, banderaReq, fecha, id, soloBanderas } from "../lib/args.ts";
import { errorUso } from "../lib/errores.ts";
import { type Resultado, dia, pesos, tabla } from "../lib/salida.ts";
import { valorDe } from "./cobro.ts";

export const AYUDA = [
  "calidev gasto listar [--desde AAAA-MM-DD] [--hasta AAAA-MM-DD] [--tipo fijo|variable] [--categoria C] [--empresa ID]",
  "calidev gasto crear --proveedor P --concepto C --valor V [--moneda COP|EUR|USD] [--fecha AAAA-MM-DD] [--tipo fijo|variable]",
  "                    [--categoria C] [--metodo tarjeta|transferencia|debito|efectivo] [--notas T] [--empresa ID]   Sin --empresa es gasto general de Calidev",
].join("\n");

type Gasto = {
  id: number; fecha: string; proveedor: string; concepto: string; valor: string; moneda: string;
  tipo: string; categoria: string | null; empresa: string | null; valor_cop?: number;
};

const linea = (g: Gasto) => `#${g.id} ${dia(g.fecha)} · ${g.proveedor} · ${g.concepto} · ${pesos(g.valor, g.moneda)} · ${g.tipo}${g.categoria ? ` · ${g.categoria}` : ""}${g.empresa ? ` · ${g.empresa}` : ""}`;

export async function gasto(sub: string | undefined, a: Args): Promise<Resultado> {
  if (sub === "listar") {
    soloBanderas(a, ["desde", "hasta", "tipo", "categoria", "empresa"]);
    const desde = bandera(a, "desde");
    const hasta = bandera(a, "hasta");
    const empresa = bandera(a, "empresa");
    const { cuerpo } = await pedir<{ gastos: Gasto[] }>("/gastos", {
      consulta: {
        desde: desde ? fecha(desde, "desde") : undefined, hasta: hasta ? fecha(hasta, "hasta") : undefined,
        tipo: bandera(a, "tipo"), categoria: bandera(a, "categoria"), empresa_id: empresa ? id(empresa, "empresa") : undefined,
      },
    });
    return {
      datos: cuerpo,
      texto: tabla(["ID", "FECHA", "PROVEEDOR", "CONCEPTO", "VALOR", "TIPO", "CATEGORÍA", "EMPRESA"],
        cuerpo.gastos.map((g) => [g.id, dia(g.fecha), g.proveedor, g.concepto, pesos(g.valor, g.moneda), g.tipo, g.categoria ?? "", g.empresa ?? ""])),
    };
  }

  if (sub === "crear") {
    soloBanderas(a, ["proveedor", "concepto", "valor", "moneda", "fecha", "tipo", "categoria", "metodo", "notas", "empresa"]);
    const moneda = (bandera(a, "moneda") ?? "COP").toUpperCase();
    const f = bandera(a, "fecha");
    const empresa = bandera(a, "empresa");
    const r = await pedir<{ gasto: Gasto }>("/gastos", {
      cuerpo: {
        proveedor: banderaReq(a, "proveedor"), concepto: banderaReq(a, "concepto"), valor: valorDe(banderaReq(a, "valor"), moneda), moneda,
        fecha: f ? fecha(f, "fecha") : undefined, tipo: bandera(a, "tipo"), categoria: bandera(a, "categoria"),
        metodo: bandera(a, "metodo"), notas: bandera(a, "notas"), empresa_id: empresa ? id(empresa, "empresa") : undefined,
      },
      idempotencia: bandera(a, "idempotency-key"),
    });
    return { datos: r.cuerpo, texto: `Registrado ${linea(r.cuerpo.gasto)}` };
  }

  throw errorUso(`gasto: usa listar o crear.\n${AYUDA}`);
}
