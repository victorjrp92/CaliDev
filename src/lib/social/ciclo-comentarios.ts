import type { Acciones } from "./acciones";
import * as datos from "./datos";
import { evento } from "./db";
import { codigoPersona } from "./enlaces";
import * as ig from "./instagram";
import { clasificarComentario } from "./jev";
import { redactar } from "./redactor";
import { accionFinal, debeAbrirConversacion, decidir, puedeRespuestaPrivada, respuestaRotada, siguienteRevision, fechaIg } from "./reglas";
import type { Accion, Automatizacion } from "./tipos";

const CUENTA = "calidevdev";

const OBJETIVO_IA: Record<string, string> = {
  felicitacion: "agradecer con calidez la felicitación o los buenos deseos",
  etiqueta_emoji: "agradecer que comparta o reaccione, muy corto",
  quiere_contacto: "agradecer su interés y decirle que le escribimos por mensaje directo",
  otro: "responder con amabilidad",
};

const alAzar = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

export interface ResumenComentarios {
  revisadas: number; nuevos: number; respondidos: number; revision: number; alertas: number; errores: number;
}

/** Texto de la respuesta pública según la acción (null = no se responde). */
async function textoPublico(accion: Accion, tipo: string, texto: string, a: Automatizacion, turno: number) {
  switch (accion) {
    case "ia": return redactar(texto, OBJETIVO_IA[tipo] ?? OBJETIVO_IA.otro, a.contexto);
    case "contacto": {
      const fija = a.textos.flujoDm === "recurso" ? respuestaRotada(a.textos.recurso?.publicas, turno) : null;
      return fija ?? redactar(texto, OBJETIVO_IA.quiere_contacto, a.contexto);
    }
    case "fijo_aliado": return alAzar(a.textos.pubAliado);
    case "fijo_critica": return alAzar(a.textos.pubCritica);
    case "revision": return redactar(texto, OBJETIVO_IA.otro, a.contexto); // borrador
    case "ignorar": return null;
  }
}

async function procesar(c: ig.ComentarioIg, a: Automatizacion, acc: Acciones, r: ResumenComentarios, turno: number) {
  const usuario = c.from?.username ?? c.username ?? null;
  const igsid = c.from?.id ?? null;
  const { tipo, confianza } = await clasificarComentario(c.text, a.contexto);
  const accion = accionFinal(decidir(tipo, confianza, a), c.text, { ...a, flujoDm: a.textos.flujoDm });
  const respuesta = await textoPublico(accion, tipo, c.text, a, turno);

  const reservado = await datos.reservarComentario({
    id: c.id, mediaId: a.mediaId, usuario, igsid, texto: c.text, ts: c.timestamp,
    tipo, confianza, accion, respuesta, meGusta: c.like_count ?? null,
  });
  if (!reservado) return; // otro ciclo ya lo tomó

  if (accion === "revision") {
    await datos.confirmarComentario(c.id, "revision");
    r.revision++;
    return;
  }
  if (accion === "ignorar") {
    await datos.confirmarComentario(c.id, "alerta");
    await evento(`Ofensa o spam de @${usuario} (sin responder): ${c.text.slice(0, 120)}`, "alerta", a.mediaId);
    r.alertas++;
    return;
  }

  try {
    await acc.responderComentario(c.id, respuesta!);
    if (accion === "contacto" && igsid && puedeRespuestaPrivada(c.timestamp)) {
      const yaEntro = await datos.entroPorPublicacion(igsid, a.mediaId);
      const previa = await datos.persona(igsid);
      if (debeAbrirConversacion(yaEntro, previa?.paso ?? null)) {
        const recurso = a.textos.flujoDm === "recurso" ? a.textos.recurso : undefined;
        const botones = recurso ? [recurso.botonEnviar]
          : a.textos.flujoDm === "preguntas" ? [] : [a.textos.botonSi, a.textos.botonNo, a.textos.botonAliado];
        await acc.respuestaPrivada(c.id, recurso ? recurso.apertura : a.textos.pregunta, botones);
        if (!acc.simulacion) {
          await datos.registrarEntrada({
            igsid, usuario, codigo: codigoPersona(igsid, process.env.SOCIAL_SAL ?? "calidev"),
            mediaId: a.mediaId, commentId: c.id, paso: recurso ? "esperando_recurso" : "esperando_boton",
          });
        }
      }
    }
    await datos.confirmarComentario(c.id, acc.simulacion ? "simulado" : "respondido");
    if (accion === "fijo_critica") {
      await evento(`Crítica de @${usuario}: ${c.text.slice(0, 120)}`, "alerta", a.mediaId);
      r.alertas++;
    }
    r.respondidos++;
  } catch (e) {
    await datos.confirmarComentario(c.id, "error", (e as Error).message.slice(0, 300));
    await evento(`Error respondiendo a @${usuario}: ${(e as Error).message}`, "error", a.mediaId);
    r.errores++;
  }
}

export async function cicloComentarios(acc: Acciones): Promise<ResumenComentarios> {
  const r: ResumenComentarios = { revisadas: 0, nuevos: 0, respondidos: 0, revision: 0, alertas: 0, errores: 0 };
  const pendientes = await datos.automatizacionesPendientes();
  if (!pendientes.length) return r;

  // Una sola llamada (10 publicaciones) para saber cuáles tienen algo nuevo.
  // Pedir 50 eran 5 llamadas de ~4 s: el ciclo pasaba de 60 s, el reloj lo
  // encontraba ocupado y la respuesta tardaba 2 min (12 nov 2026).
  const conteos = new Map((await ig.publicaciones(10)).map((p) => [p.id, p.comments_count ?? 0]));

  for (const a of pendientes) {
    // Si la publicación no está entre las 10 últimas, se leen sus comentarios igual.
    const conteo = conteos.get(a.mediaId) ?? -1;
    const edad = Date.now() - (a.activadoEn ? Date.parse(a.activadoEn) : Date.now());
    const proxima = siguienteRevision(edad);
    if (proxima === null) {
      await evento("Automatización apagada: pasaron 14 días desde que se activó", "info", a.mediaId);
    }
    let completo = true;
    if (conteo !== a.conteoVisto) {
      r.revisadas++;
      const vistos = await datos.idsComentarios(a.mediaId);
      const nuevos = (await ig.comentarios(a.mediaId))
        .filter((c) => !vistos.has(c.id) && !c.parent_id)
        .filter((c) => (c.from?.username ?? c.username) !== CUENTA)
        .filter((c) => !a.activadoEn || fechaIg(c.timestamp) >= Date.parse(a.activadoEn))
        .sort((x, y) => fechaIg(x.timestamp) - fechaIg(y.timestamp));
      for (const [i, c] of nuevos.entries()) {
        if (!acc.caben(2)) { completo = false; break; }
        r.nuevos++;
        try {
          await procesar(c, a, acc, r, vistos.size + i);
        } catch (e) {
          // Falló antes de reservar (Jev, Gemini, red): no salió nada a
          // Instagram. No se da el conteo por visto, así se reintenta.
          completo = false;
          r.errores++;
          await evento(`No se pudo procesar un comentario: ${(e as Error).message}`, "error", a.mediaId);
        }
      }
    }
    // Si no alcanzó el tope, el conteo se da por visto; si no, se revisa en el próximo minuto.
    await datos.programarRevision(a.mediaId, completo ? proxima : 60_000, completo && conteo >= 0 ? conteo : a.conteoVisto);
    if (!acc.caben(2)) break;
  }
  return r;
}
