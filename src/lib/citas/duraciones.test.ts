import { test } from "node:test";
import assert from "node:assert/strict";
import type { Cita } from "./datos";
import { duracionDe, horarioDeCita, textoDuracion } from "./horarios";
import { horariosAgendaPublica } from "./libres";
import { correoInvitacion } from "./correo-invitacion";

const minutos = (h: { inicio: Date; fin: Date }) => (h.fin.getTime() - h.inicio.getTime()) / 60e3;

test("la llamada de diagnóstico y la propuesta duran 30 minutos", () => {
  for (const tipo of [null, "primera", "segunda"]) {
    assert.equal(duracionDe({ tipo }), 30, String(tipo));
    assert.equal(textoDuracion({ tipo }), "30 minutos", String(tipo));
    assert.equal(minutos(horarioDeCita({ inicio: "2030-03-06T13:00:00.000Z", tipo })!), 30, String(tipo));
  }
});

test("la sesión de un cliente sigue siendo de una hora: es lo que dice su contrato", () => {
  assert.equal(duracionDe({ tipo: "sesion" }), 60);
  assert.equal(textoDuracion({ tipo: "sesion" }), "1 hora");
  assert.equal(minutos(horarioDeCita({ inicio: "2030-03-06T13:00:00.000Z", tipo: "sesion" })!), 60);
});

test("la agenda pública ofrece horarios de 30 minutos", () => {
  const lista = horariosAgendaPublica(new Date("2030-03-04T12:00:00Z"));
  assert.ok(lista.length > 0);
  for (const h of lista) assert.equal(minutos(h), 30, h.id);
});

test("la invitación a la primera llamada no habla de una hora de duración", () => {
  const cita = { id: 1, token: "a".repeat(32), nombre: "Ana Prueba", correo: "ana@ejemplo.co", inicio: null, secuencia: 0, horarios: "2030-03-06T08", tipo: "primera", mensaje: null } as Cita;
  const c = correoInvitacion(cita);
  assert.ok(c.html.includes("30 minutos"));
  assert.doesNotMatch(c.html + c.texto, /1 hora|de una hora/);
});
