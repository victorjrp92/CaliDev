import { type Cupo, cupoDelDia } from "../envio-flujo";
import { cuidarAdopcion } from "./adopcion";
import { avisarBlog } from "./blog";
import { enviarNovedades } from "./novedades";
import { prepararBorradores } from "./seguimiento";

/**
 * Los cuatro flujos de la ola 4, uno detrás de otro (el tope semanal cuenta
 * lo que el anterior acaba de enviar). Comparten el cupo de correos de la
 * corrida; el que falla no frena a los demás.
 */
async function correr<T>(f: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await f();
  } catch (e) {
    console.error("CRM flujos:", e);
    return { error: (e as Error).message };
  }
}

export async function correrFlujos(cupo: Cupo = cupoDelDia(), ahora = new Date()) {
  const seguimiento = await correr(() => prepararBorradores(ahora));
  // Primero lo de servicio (adopción, novedades), después lo de marketing (blog).
  const adopcion = await correr(() => cuidarAdopcion(cupo, ahora));
  const novedades = await correr(() => enviarNovedades(cupo, ahora));
  const blog = await correr(() => avisarBlog(cupo, ahora));
  return { seguimiento, adopcion, novedades, blog, cupo_restante: cupo.restantes };
}
