import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "./actor";
import { cuidarAdopcion } from "./agentes/adopcion";
import { avisarBlog } from "./agentes/blog";
import { actorDeAgente } from "./agentes/identidad";
import { enviarNovedades } from "./agentes/novedades";
import { prepararBorradores } from "./agentes/seguimiento";
import { descartarBorrador, enviarBorrador, listarBorradores } from "./borradores";
import { type Cupo, enviarPorFlujo } from "./envio-flujo";
import { asegurarEsquema } from "./esquema";
import { aprobarFlujo, editarFlujo, flujoPorTipo } from "./flujos";
import { enviarCorreoA, marcarBaja } from "./mensajes";
import { aprobarNovedad, crearNovedad, descartarNovedad, marcarNovedades } from "./novedades";
import { crearOportunidad } from "./oportunidades";
import { tienePermiso } from "./permisos";
import { crearPersona } from "./personas";
import { type Salida, usarTransporte } from "./resend";
import { crearUsuario } from "./usuarios";

/**
 * Flujos de los agentes (spec-vendedor §7, ola 4): solo envían con la versión
 * aprobada por el dueño, una vez por persona y cosa, con tope de un correo
 * por semana sumando todos (humanos incluidos), y el blog solo con
 * consentimiento. El seguimiento deja borradores; los envía una persona.
 *   SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/flujos.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
let n = 0;
const salidas: Salida[] = [];
let falla = false;
usarTransporte({
  async enviar(x) {
    if (falla) throw new Error("Resend respondió 500: caído");
    salidas.push(x);
    return { id: `re_fl_${s}_${salidas.length}` };
  },
  async leerRecibido() {
    throw new Error("no aplica");
  },
});

const codigo = (estado: number, c: string) => (e: unknown) => {
  const x = e as { estado?: number; codigo?: string };
  return x.estado === estado && x.codigo === c;
};
const cupo = (): Cupo => ({ restantes: 100000, espacioMs: 0 });
const DIA = 864e5;

async function usuario(rol: "dueno" | "socia" | "vendedor"): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: `Marta ${rol} ${++n}`, correo: `fl${n}+${s}@prueba.dev`, tipo: "humano", rol });
  return { usuario, origen: "ui", alcances: null, claveId: null };
}
const persona = async (a: Actor, correo: string | null = `flc${++n}+${s}@prueba.dev`) =>
  crearPersona(a, { nombre: `Jorge Díaz ${n}`, correo, empresa: `Panadería ${n} ${s}`, origen: "prueba" });
const correosA = (correo: string | null) => salidas.filter((x) => x.para === correo);

/** Deja el flujo en un estado conocido: texto propio de esta corrida, activo y aprobado. */
async function flujoListo(dueno: Actor, tipo: "seguimiento" | "adopcion" | "novedades" | "blog", extra: Record<string, unknown> = {}) {
  const f = await editarFlujo(dueno, tipo, { activo: true, dias: 7, ...extra });
  return aprobarFlujo(dueno, tipo, f.version);
}

test("permisos: aprueban flujos el dueño y la socia (administradora); socia edita y escribe novedades; agentes nada de flujos", () => {
  const u = (rol: string, tipo: "humano" | "agente" = "humano") => ({ rol, tipo });
  assert.equal(tienePermiso(u("dueno"), null, "flujos:aprobar"), true);
  assert.equal(tienePermiso(u("socia"), null, "flujos:aprobar"), true, "Victor, 20-dic-2026: Karen es administradora");
  assert.equal(tienePermiso(u("vendedor"), null, "flujos:aprobar"), false);
  assert.equal(tienePermiso(u("socia"), null, "flujos:editar"), true);
  assert.equal(tienePermiso(u("socia"), null, "novedades:escribir"), true);
  assert.equal(tienePermiso(u("vendedor"), null, "flujos:editar"), false);
  assert.equal(tienePermiso(u("agente", "agente"), ["*"], "flujos:aprobar"), false);
  assert.equal(tienePermiso(u("agente", "agente"), ["*"], "flujos:editar"), false);
});

test("versión: editar el texto lo deja sin aprobar, encender no; aprobar una versión vieja da 409", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const socia = await usuario("socia");
  const f0 = await flujoListo(dueno, "adopcion", { asunto: `Arranque ${s}` });
  assert.equal(f0.aprobado_version, f0.version);
  const apagado = await editarFlujo(socia, "adopcion", { activo: false });
  assert.equal(apagado.version, f0.version, "encender o apagar no cambia la versión");
  const editado = await editarFlujo(socia, "adopcion", { cuerpo: `Hola {nombre}, ¿te ayudamos con {producto}? ${s}` });
  assert.equal(editado.version, f0.version + 1);
  assert.notEqual(editado.aprobado_version, editado.version, "el texto nuevo queda sin aprobar");
  const dias = await editarFlujo(socia, "adopcion", { dias: 9 });
  assert.equal(dias.version, editado.version + 1, "cambiar cada cuánto también se aprueba");
  await assert.rejects(aprobarFlujo(await usuario("vendedor"), "adopcion", dias.version), /flujos:aprobar/);
  await assert.rejects(aprobarFlujo(dueno, "adopcion", editado.version), codigo(409, "version_cambio"));
  await assert.rejects(editarFlujo(socia, "adopcion", { asunto: "  " }), codigo(400, "campo_requerido"));
  await assert.rejects(editarFlujo(socia, "adopcion", { dias: 0 }), codigo(400, "campo_invalido"));
  await assert.rejects(editarFlujo(socia, "nada", {}), codigo(404, "no_existe"));
});

test("envío por flujo: sin aprobar no sale; tope semanal sumando humanos; no repite; baja; fallo libera la reserva", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  const agente = await actorDeAgente("adopcion");
  const f = await flujoListo(dueno, "adopcion", { asunto: `Ayuda con {producto} ${s}`, cuerpo: "Hola {nombre}, ¿cómo va {empresa} con {producto}?" });

  const sinAprobar = await editarFlujo(dueno, "adopcion", { asunto: `Otro asunto ${s}` });
  const p0 = await persona(dueno);
  await assert.rejects(enviarPorFlujo(agente, sinAprobar, { personaId: p0.id, clave: "x" }, cupo()), codigo(409, "flujo_sin_aprobar"));
  assert.equal(correosA(p0.correo).length, 0);
  const ok = await aprobarFlujo(dueno, "adopcion", sinAprobar.version);
  assert.equal(ok.asunto, `Otro asunto ${s}`);
  await editarFlujo(dueno, "adopcion", { asunto: f.asunto });
  const fl = await aprobarFlujo(dueno, "adopcion", (await flujoPorTipo("adopcion")).version);

  // Sale, con variables, como servicio (sin enlace de baja comercial) y marcado con el flujo.
  const p = await persona(dueno);
  const r1 = await enviarPorFlujo(agente, fl, { personaId: p.id, clave: `c1`, serie: "prueba", variables: { producto: "ServiNomic" } }, cupo());
  assert.equal(r1.resultado, "enviado");
  const [c] = correosA(p.correo);
  assert.equal(c.asunto, `Ayuda con ServiNomic ${s}`);
  assert.match(c.texto, /^Hola Jorge, ¿cómo va Panadería \d+ \d+ con ServiNomic\?/);
  assert.doesNotMatch(c.texto, /date de baja|no recibir más correos/i);
  const m = (await sql<{ flujo: string; categoria: string; autor_id: number }>`SELECT flujo, categoria, autor_id FROM crm_mensajes WHERE id = ${r1.mensaje_id!}`).rows[0];
  assert.deepEqual([m.flujo, m.categoria, m.autor_id], ["adopcion", "servicio", agente.usuario.id]);

  // Misma clave: no se repite. Otra clave la misma semana: tope.
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: p.id, clave: `c1` }, cupo())).resultado, "repetido");
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: p.id, clave: `c2` }, cupo())).resultado, "tope");
  assert.equal(correosA(p.correo).length, 1);

  // Un correo de una persona (el vendedor) también cuenta para el tope.
  const q = await persona(dueno);
  await enviarCorreoA(vend, { personaId: q.id, asunto: "Hola", cuerpo: "Te escribo yo." });
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: q.id, clave: "c1" }, cupo())).resultado, "tope");
  // Lo de hace más de 7 días ya no cuenta.
  await sql`UPDATE crm_mensajes SET created_at = NOW() - INTERVAL '8 days' WHERE persona_id = ${q.id}`;
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: q.id, clave: "c1" }, cupo())).resultado, "enviado");

  // Una reserva en curso (otro flujo enviando) cuenta para el tope; una tarea de llamar no.
  const enCurso = await persona(dueno);
  await sql`INSERT INTO crm_flujo_envios (flujo, persona_id, clave) VALUES ('novedades', ${enCurso.id}, 'n0')`;
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: enCurso.id, clave: "c1" }, cupo())).resultado, "tope");
  const conTarea = await persona(dueno);
  await sql`INSERT INTO crm_flujo_envios (flujo, persona_id, clave, tarea_id) VALUES ('adopcion', ${conTarea.id}, 't0', 999)`;
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: conTarea.id, clave: "c1" }, cupo())).resultado, "enviado");

  // Baja de servicio, sin correo, sin cupo.
  const b = await persona(dueno);
  await marcarBaja(null, b.id, "servicio", "prueba");
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: b.id, clave: "c1" }, cupo())).resultado, "con_baja");
  const sc = await persona(dueno, null);
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: sc.id, clave: "c1" }, cupo())).resultado, "sin_correo");
  const nada = await persona(dueno);
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: nada.id, clave: "c1" }, { restantes: 0, espacioMs: 0 })).resultado, "sin_cupo");

  // Resend falla: queda «fallo» en el historial, la reserva se borra y otro día sale.
  const z = await persona(dueno);
  falla = true;
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: z.id, clave: "c1" }, cupo())).resultado, "fallo");
  falla = false;
  assert.equal((await sql`SELECT 1 FROM crm_flujo_envios WHERE persona_id = ${z.id}`).rows.length, 0);
  assert.equal((await enviarPorFlujo(agente, fl, { personaId: z.id, clave: "c1" }, cupo())).resultado, "enviado", "el fallido no cuenta para el tope");
});

test("seguimiento: borrador para el lead frío; lo envía una persona con un clic; no se duplica", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  await editarFlujo(dueno, "seguimiento", { activo: false });
  assert.equal((await prepararBorradores(new Date(), 100000)).omitido, "inactivo");
  await editarFlujo(dueno, "seguimiento", { activo: true, dias: 7 }); // no necesita aprobación: no envía solo

  const lead = async (o: { paso?: string; correo?: string | null } = {}) => {
    const p = await persona(dueno, o.correo === undefined ? `fls${++n}+${s}@prueba.dev` : o.correo);
    const op = await crearOportunidad(dueno, { titulo: `Lead ${n} ${s}`, personaId: p.id, etapa: "propuesta", proximoPaso: "Llamar", proximoPasoAt: o.paso ?? "2026-01-05" });
    await sql`UPDATE crm_oportunidades SET responsable_id = ${vend.usuario.id}, updated_at = NOW() - INTERVAL '10 days' WHERE id = ${op.id}`;
    return { p, op };
  };
  const frio = await lead();
  const conPasoFuturo = await lead({ paso: new Date(Date.now() + 5 * DIA).toISOString().slice(0, 10) });
  const conMensaje = await lead();
  await enviarCorreoA(vend, { personaId: conMensaje.p.id, asunto: "Seguimos", cuerpo: "Hola" });
  const conBaja = await lead();
  await marcarBaja(null, conBaja.p.id, "comercial", "prueba");
  const sinCorreo = await lead({ correo: null });

  const r = await prepararBorradores(new Date(), 100000);
  assert.ok(r.borradores >= 1);
  const mios = await listarBorradores(vend, { deONadie: vend.usuario.id, limite: 100000 });
  const deEste = (id: number) => mios.filter((b) => b.oportunidad_id === id);
  assert.equal(deEste(frio.op.id).length, 1, "el lead frío tiene su borrador");
  for (const x of [conPasoFuturo, conMensaje, conBaja, sinCorreo]) assert.equal(deEste(x.op.id).length, 0, `sin borrador: ${x.op.titulo}`);
  const b = deEste(frio.op.id)[0];
  // La plantilla de la etapa «propuesta», con el nombre de pila del vendedor.
  assert.match(b.cuerpo, /^Hola Jorge/);
  assert.equal((await prepararBorradores(new Date(), 100000)).borradores >= 0, true);
  assert.equal((await listarBorradores(vend, { limite: 100000 })).filter((x) => x.oportunidad_id === frio.op.id).length, 1, "segunda corrida: no duplica");

  // Enviar: con el remitente y el permiso de quien hace clic; dos clics no mandan dos.
  const antes = correosA(frio.p.correo).length;
  falla = true;
  await assert.rejects(enviarBorrador(vend, b.id), codigo(502, "correo_fallo"));
  falla = false;
  assert.equal((await listarBorradores(vend, { limite: 100000 })).some((x) => x.id === b.id), true, "si no sale, vuelve a pendiente");
  const env = await enviarBorrador(vend, b.id, { cuerpo: `${b.cuerpo}\nRetocado ${s}` });
  assert.equal(correosA(frio.p.correo).length, antes + 1);
  assert.match(correosA(frio.p.correo).at(-1)!.texto, new RegExp(`Retocado ${s}`));
  const m = (await sql<{ autor_id: number; flujo: string | null }>`SELECT autor_id, flujo FROM crm_mensajes WHERE id = ${env.mensaje_id}`).rows[0];
  assert.deepEqual([m.autor_id, m.flujo], [vend.usuario.id, null], "lo envió una persona, no un flujo");
  await assert.rejects(enviarBorrador(vend, b.id), codigo(409, "ya_decidido"));
  const agente = await actorDeAgente("seguimiento");
  await assert.rejects(enviarBorrador(agente, b.id), /mensajes:enviar/);

  // Descartar. Recién enviado, el lead ya no está frío: no hay borrador nuevo.
  const otro = await lead();
  await prepararBorradores(new Date(), 100000);
  const bo = (await listarBorradores(vend, { limite: 100000 })).find((x) => x.oportunidad_id === otro.op.id)!;
  await descartarBorrador(vend, bo.id);
  await assert.rejects(descartarBorrador(vend, bo.id), codigo(409, "ya_decidido"));
  await prepararBorradores(new Date(), 100000);
  for (const id of [frio.op.id, otro.op.id]) assert.equal((await listarBorradores(vend, { limite: 100000 })).some((x) => x.oportunidad_id === id), false);
});

test("adopción: sin uso → correo; sigue sin uso y no contestó → tarea; en riesgo → tarea sin correo; pausado no", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const vend = await usuario("vendedor");
  await flujoListo(dueno, "adopcion", { asunto: `Arranca con {producto} ${s}`, cuerpo: "Hola {nombre}, ¿te ayudamos con {producto}?" });
  const prod = (await sql<{ id: number }>`INSERT INTO crm_productos (nombre) VALUES (${`Producto adopción ${s}`}) RETURNING id`).rows[0].id;
  const proyecto = async (estado: string, usoViejo: number) => {
    const p = await persona(dueno);
    const pr = (await sql<{ id: number }>`
      INSERT INTO crm_proyectos (nombre, persona_id, producto_id, responsable_id, estado) VALUES (${`Proyecto ${n} ${s}`}, ${p.id}, ${prod}, ${vend.usuario.id}, ${estado}) RETURNING id`).rows[0].id;
    // Reportó (día de hoy en 0); `usoViejo` > 0 = la usaban hace 20 días.
    await sql`INSERT INTO crm_uso_diario (proyecto_id, dia, sesiones) VALUES (${pr}, (NOW() AT TIME ZONE 'America/Bogota')::date, 0)`;
    if (usoViejo) await sql`INSERT INTO crm_uso_diario (proyecto_id, dia, sesiones) VALUES (${pr}, (NOW() AT TIME ZONE 'America/Bogota')::date - 20, ${usoViejo})`;
    return { p, pr };
  };
  const sinUso = await proyecto("activo", 0);
  const contesta = await proyecto("activo", 0);
  const riesgo = await proyecto("activo", 12);
  const pausado = await proyecto("pausado", 0);
  const tareasDe = async (pr: number) =>
    (await sql<{ titulo: string; asignada_a: number }>`SELECT titulo, asignada_a FROM crm_tareas WHERE entidad = 'proyecto' AND entidad_id = ${String(pr)}`).rows;

  const hoy = new Date();
  await cuidarAdopcion(cupo(), hoy);
  assert.equal(correosA(sinUso.p.correo).length, 1, "sin uso: un correo de ayuda");
  assert.equal(correosA(sinUso.p.correo)[0].asunto, `Arranca con Producto adopción ${s} ${s}`);
  assert.equal((await tareasDe(sinUso.pr)).length, 0);
  assert.equal(correosA(riesgo.p.correo).length, 0, "en riesgo: llamar, no escribir");
  const tr = await tareasDe(riesgo.pr);
  assert.equal(tr.length, 1);
  assert.match(tr[0].titulo, /^Llamar a Jorge Díaz \d+: dejó de usar Producto adopción/);
  assert.equal(tr[0].asignada_a, vend.usuario.id, "la tarea va al responsable del proyecto");
  assert.equal(correosA(pausado.p.correo).length + (await tareasDe(pausado.pr)).length, 0, "pausado no se toca");

  assert.equal(correosA(contesta.p.correo).length, 1);
  await sql`INSERT INTO crm_mensajes (canal, sentido, persona_id, hilo, cuerpo, estado) VALUES ('correo', 'entrante', ${contesta.p.id}, ${`h${s}`}, 'Gracias, el lunes entramos', 'recibido')`;

  // Misma semana: nada nuevo.
  await cuidarAdopcion(cupo(), hoy);
  assert.equal(correosA(sinUso.p.correo).length, 1);
  assert.equal((await tareasDe(riesgo.pr)).length, 1);

  // A los 8 días sigue sin uso y no contestó: tarea de llamar, no un segundo correo.
  const despues = new Date(hoy.getTime() + 8 * DIA);
  await cuidarAdopcion(cupo(), despues);
  assert.equal(correosA(sinUso.p.correo).length, 1);
  const ts = await tareasDe(sinUso.pr);
  assert.equal(ts.length, 1);
  assert.match(ts[0].titulo, /no ha empezado a usar .* y no contestó el correo$/);
  assert.equal((await tareasDe(riesgo.pr)).length, 2, "en riesgo: otra tarea a la siguiente ventana");
  assert.equal((await tareasDe(contesta.pr)).length, 0, "contestó: no se le llama, se le vuelve a escribir");
});

test("novedades: la escribe el equipo, la aprueban dueño o socia, no el vendedor, llega a los clientes de ese producto una vez", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  const socia = await usuario("socia");
  await flujoListo(dueno, "novedades", { asunto: `Novedad de {producto}: {titulo}`, cuerpo: "Hola {nombre},\n\n{novedad}" });
  const prodA = (await sql<{ id: number }>`INSERT INTO crm_productos (nombre) VALUES (${`App A ${s}`}) RETURNING id`).rows[0].id;
  const prodB = (await sql<{ id: number }>`INSERT INTO crm_productos (nombre) VALUES (${`App B ${s}`}) RETURNING id`).rows[0].id;
  const cliente = async (producto: number, estado = "activo") => {
    const p = await persona(dueno);
    await sql`INSERT INTO crm_proyectos (nombre, persona_id, producto_id, estado) VALUES (${`Cliente ${n} ${s}`}, ${p.id}, ${producto}, ${estado})`;
    return p;
  };
  const deA = await cliente(prodA);
  const deAenArranque = await cliente(prodA, "arranque");
  const deB = await cliente(prodB);
  const cerrado = await cliente(prodA, "cerrado");

  const nov = await crearNovedad(socia, { titulo: `Reportes en PDF ${s}`, cuerpo: "Ya puedes descargar el reporte del mes en PDF.", productoId: prodA });
  assert.equal(nov.estado, "borrador");
  await enviarNovedades(cupo());
  assert.equal(correosA(deA.correo).length, 0, "en borrador no sale");
  await assert.rejects(aprobarNovedad(await usuario("vendedor"), nov.id), /flujos:aprobar/);
  await aprobarNovedad(dueno, nov.id);
  await assert.rejects(aprobarNovedad(dueno, nov.id), codigo(409, "ya_decidida"));
  await enviarNovedades(cupo());
  for (const p of [deA, deAenArranque]) {
    const [c] = correosA(p.correo);
    assert.equal(c?.asunto, `Novedad de App A ${s}: Reportes en PDF ${s}`);
    assert.match(c.texto, /Ya puedes descargar el reporte del mes en PDF\./);
  }
  assert.equal(correosA(deB.correo).length, 0, "otro producto no");
  assert.equal(correosA(cerrado.correo).length, 0, "cliente cerrado no");
  await sql`UPDATE crm_mensajes SET created_at = NOW() - INTERVAL '8 days' WHERE persona_id = ${deA.id}`;
  await enviarNovedades(cupo());
  assert.equal(correosA(deA.correo).length, 1, "una vez por persona y novedad");

  // Descartar frena lo que falta.
  const tarde = await cliente(prodA);
  const n2 = await crearNovedad(socia, { titulo: `Otra ${s}`, cuerpo: "Algo más.", productoId: prodA });
  await aprobarNovedad(dueno, n2.id);
  await descartarNovedad(socia, n2.id);
  await enviarNovedades(cupo());
  assert.equal(correosA(tarde.correo).some((c) => c.asunto.includes(`Otra ${s}`)), false);
  await assert.rejects(crearNovedad(socia, { titulo: "x", cuerpo: "" }), codigo(400, "campo_requerido"));
});

test("blog: artículo nuevo solo a quien quiere novedades y sin baja comercial; una vez; viejo no", async () => {
  await asegurarEsquema();
  const dueno = await usuario("dueno");
  await flujoListo(dueno, "blog", { asunto: "{titulo}", cuerpo: "Hola {nombre}:\n{resumen}\n{enlace}" });
  const hoy = new Date();
  const fecha = (d: number) => new Date(hoy.getTime() - d * DIA).toISOString().slice(0, 10);
  const articulos = [
    { slug: `nuevo-${s}`, title: `Artículo nuevo ${s}`, description: "Cómo ahorrar horas de nómina.", date: fecha(1) },
    { slug: `viejo-${s}`, title: `Artículo viejo ${s}`, description: "Viejo.", date: fecha(30) },
  ];
  const quiere = await persona(dueno);
  await marcarNovedades(dueno, quiere.id, true, "prueba");
  const noQuiere = await persona(dueno);
  const conBaja = await persona(dueno);
  await marcarNovedades(dueno, conBaja.id, true, "prueba");
  await marcarBaja(null, conBaja.id, "comercial", "prueba");
  const seArrepintio = await persona(dueno);
  await marcarNovedades(dueno, seArrepintio.id, true, "prueba");
  await marcarNovedades(dueno, seArrepintio.id, false, "prueba");

  await avisarBlog(cupo(), hoy, articulos);
  const [c] = correosA(quiere.correo);
  assert.equal(c?.asunto, `Artículo nuevo ${s}`);
  assert.match(c.texto, new RegExp(`/es/blog/nuevo-${s}`));
  assert.match(c.texto, /date de baja|no recibir más correos/i, "el blog es comercial: lleva baja");
  for (const p of [noQuiere, conBaja, seArrepintio]) assert.equal(correosA(p.correo).length, 0, `no le llega a ${p.nombre}`);
  await sql`UPDATE crm_mensajes SET created_at = NOW() - INTERVAL '8 days' WHERE persona_id = ${quiere.id}`;
  await avisarBlog(cupo(), hoy, articulos);
  assert.equal(correosA(quiere.correo).length, 1, "el mismo artículo no se repite y el viejo no sale");
  await assert.rejects(marcarNovedades(dueno, quiere.id, "sí", "prueba"), codigo(400, "campo_invalido"));
  // El envío mismo también lo comprueba, no solo la lista del agente.
  const fb = await flujoPorTipo("blog");
  assert.equal((await enviarPorFlujo(await actorDeAgente("blog"), fb, { personaId: noQuiere.id, clave: "b:x" }, cupo())).resultado, "sin_consentimiento");
});
