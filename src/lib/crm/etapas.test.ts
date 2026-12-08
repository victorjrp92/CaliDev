import assert from "node:assert/strict";
import { test } from "node:test";
import { avanceAutomatico, ETAPAS_ABIERTAS, etapaDesdeLegado, nombreEtapa, normalizarEtapa, problemaDeCambio } from "./etapas";
import { etapaCliente } from "./etapas-clientes";
import { diasDesde, frio, GUIA_VENTA, mensajeDe, urgencia } from "./etapas-guia";

test("una oportunidad abierta exige próximo paso con fecha", () => {
  assert.equal(problemaDeCambio({ a: "propuesta" })?.campo, "proximo_paso");
  assert.equal(problemaDeCambio({ a: "propuesta", proximoPaso: "Mandar propuesta" })?.campo, "proximo_paso_at");
  assert.equal(problemaDeCambio({ a: "propuesta", proximoPaso: "Mandar", proximoPasoAt: "mañana" })?.campo, "proximo_paso_at");
  assert.equal(problemaDeCambio({ a: "propuesta", proximoPaso: "Mandar", proximoPasoAt: "2026-11-25" }), null);
});

test("perdida exige motivo; ganado y pausa no exigen próximo paso", () => {
  assert.equal(problemaDeCambio({ a: "perdido" })?.campo, "motivo_perdida_clave");
  assert.equal(problemaDeCambio({ a: "perdido", motivoPerdida: "precio" })?.campo, "motivo_perdida_clave", "el texto solo no basta: va la lista");
  assert.equal(problemaDeCambio({ a: "perdido", motivoPerdidaClave: "caro" })?.campo, "motivo_perdida_clave", "fuera de la lista");
  assert.equal(problemaDeCambio({ a: "perdido", motivoPerdidaClave: "precio" }), null);
  assert.equal(problemaDeCambio({ a: "perdido", motivoPerdidaClave: "otro" })?.campo, "motivo_perdida", "«otro» pide cuál");
  assert.equal(problemaDeCambio({ a: "perdido", motivoPerdidaClave: "otro", motivoPerdida: "Cerró el negocio" }), null);
  assert.equal(problemaDeCambio({ a: "ganado" }), null);
  assert.equal(problemaDeCambio({ a: "pausa" }), null);
  assert.equal(problemaDeCambio({ a: "cerrado" as never })?.campo, "etapa");
  assert.equal(problemaDeCambio({ a: "lead" as never })?.campo, "etapa", "las de antes no se aceptan sin normalizar");
});

test("mapeo desde el panel viejo: separa la 1.ª de la 2.ª llamada", () => {
  assert.equal(etapaDesdeLegado("por-invitar"), "nuevo");
  assert.equal(etapaDesdeLegado("por-invitar", { tieneCorreo: true }), "con_correo");
  assert.equal(etapaDesdeLegado("esperando-hora-1"), "con_correo");
  assert.equal(etapaDesdeLegado("cita-1"), "llamada1_agendada");
  assert.equal(etapaDesdeLegado("por-invitar-2"), "llamada1_hecha");
  assert.equal(etapaDesdeLegado("esperando-hora-2"), "llamada1_hecha");
  assert.equal(etapaDesdeLegado("cita-2"), "llamada2_agendada");
  assert.equal(etapaDesdeLegado("por-proponer"), "llamada2_hecha");
  assert.equal(etapaDesdeLegado("propuesta"), "propuesta");
  assert.equal(etapaDesdeLegado("ganado", { tieneCorreo: true }), "ganado");
  assert.equal(etapaDesdeLegado("inventada"), "nuevo");
});

test("las etapas de antes se traducen y conservan su nombre en el historial", () => {
  assert.equal(normalizarEtapa("lead"), "nuevo");
  assert.equal(normalizarEtapa("diagnostico_hecho"), "llamada1_hecha");
  assert.equal(normalizarEtapa("negociacion"), "propuesta");
  assert.equal(normalizarEtapa("propuesta"), "propuesta");
  assert.equal(normalizarEtapa("inventada"), "inventada");
  assert.equal(nombreEtapa("diagnostico_hecho"), "Diagnóstico hecho");
  assert.equal(nombreEtapa("llamada2_hecha"), "2.ª hecha · sin propuesta");
});

test("el backfill solo avanza y nunca cierra", () => {
  assert.equal(avanceAutomatico("nuevo", "llamada1_agendada"), "llamada1_agendada");
  assert.equal(avanceAutomatico("llamada1_hecha", "llamada2_agendada"), "llamada2_agendada", "la 2.ª cita avanza la que quedó en 1.ª");
  assert.equal(avanceAutomatico("propuesta", "llamada1_agendada"), null, "no retrocede");
  assert.equal(avanceAutomatico("nuevo", "ganado"), null, "no cierra");
  assert.equal(avanceAutomatico("perdido", "propuesta"), null, "no reabre");
});

test("cada etapa abierta tiene estrategia", () => {
  for (const e of ETAPAS_ABIERTAS) assert.ok(GUIA_VENTA[e]?.estrategia, e);
});

test("frío: se enfría el día antes del límite (70 % en los largos), al límite vence; sin límite nunca", () => {
  assert.equal(frio(0, 3), "al_dia");
  assert.equal(frio(1, 3), "al_dia");
  assert.equal(frio(2, 3), "enfriando");
  assert.equal(frio(1, 2), "enfriando");
  assert.equal(frio(9, 14), "al_dia");
  assert.equal(frio(10, 14), "enfriando");
  assert.equal(frio(3, 3), "vencido");
  assert.equal(frio(40, null), "al_dia");
  assert.ok(urgencia(3, 3) > urgencia(1, 3));
  assert.ok(urgencia(1, 5) > urgencia(9, null), "las de cita van al final");
  assert.equal(diasDesde("2026-12-01T10:00:00Z", new Date("2026-12-04T09:00:00Z")), 2);
  assert.equal(diasDesde(null), 0);
});

test("el mensaje lleva el nombre de pila y la empresa", () => {
  assert.equal(mensajeDe("Hola {nombre}, ¿y {empresa}?", { nombre: "Ana María Ruiz", empresa: "Aseo AR" }), "Hola Ana, ¿y Aseo AR?");
  assert.equal(mensajeDe("Hola {nombre}, ¿y {empresa}?", {}), "Hola, ¿y tu negocio?");
  assert.equal(mensajeDe(null, { nombre: "Ana" }), null);
});

test("etapa del cliente según arranque y uso", () => {
  const base = { arranqueEnviado: false, uso7: null, usoTotal: 0 };
  assert.equal(etapaCliente({ ...base, estado: "arranque" }), "sin_arrancar");
  assert.equal(etapaCliente({ ...base, estado: "arranque", arranqueEnviado: true }), "montando");
  assert.equal(etapaCliente({ ...base, estado: "activo" }), "activo", "sin reportes no se acusa de no usarla");
  assert.equal(etapaCliente({ ...base, estado: "activo", uso7: [0, 0, 0, 0, 0, 0, 0] }), "sin_uso");
  assert.equal(etapaCliente({ ...base, estado: "activo", uso7: [0, 0, 0, 0, 0, 0, 3], usoTotal: 3 }), "activo");
  assert.equal(etapaCliente({ ...base, estado: "activo", uso7: [0, 0, 0, 0, 0, 0, 0], usoTotal: 40 }), "en_riesgo");
  assert.equal(etapaCliente({ ...base, estado: "pausado" }), "en_riesgo");
  assert.equal(etapaCliente({ ...base, estado: "cerrado" }), null);
});
