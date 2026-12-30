import { CANALES, type Canal } from "@/lib/crm/bandeja/conversaciones";

type Parametros = Record<string, string | string[] | undefined>;

/** Lo que se está mirando, leído de la dirección, y cómo volver a escribirlo en un enlace. */
export function filtroDe(p: Parametros) {
  const canal = CANALES.find((c) => c === p.canal);
  const esperan = p.ver === "esperan";
  const enlace = (cambio: { canal?: Canal | null; esperan?: boolean } = {}) => {
    const c = cambio.canal === undefined ? canal : cambio.canal;
    const q = new URLSearchParams({ ...(c ? { canal: c } : {}), ...((cambio.esperan ?? esperan) ? { ver: "esperan" } : {}) }).toString();
    return q ? `?${q}` : "";
  };
  return { canal, esperan, enlace };
}
