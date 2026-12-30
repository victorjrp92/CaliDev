import assert from "node:assert/strict";
import { test } from "node:test";
import { esIngles, motivoDePase, pideBajaWhatsApp, problemaDeRespuesta } from "./reglas";

test("precio, descuento, contrato, queja y «quiero hablar con alguien» pasan a una persona", () => {
  const casos: [string, string][] = [
    ["Hola, ¿cuánto vale el sistema?", "Pregunta por el precio"],
    ["cuanto cuesta", "Pregunta por el precio"],
    ["Me mandas una cotización?", "Pregunta por el precio"],
    ["How much is it?", "Pregunta por el precio"],
    ["¿Tienen algún descuento?", "Pide un descuento"],
    ["Necesito la factura de diciembre", "Habla de contrato o factura"],
    ["quiero hablar con alguien", "Pide hablar con una persona"],
    ["¿Me puede atender una persona?", "Pide hablar con una persona"],
    ["llámenme por favor", "Pide hablar con una persona"],
    ["Can I talk to a human?", "Pide hablar con una persona"],
    ["Tengo una queja del servicio", "Tiene una queja"],
    ["la app no me funciona", "Tiene una queja"],
    ["[Mandó un audio]", "Mandó algo que no es texto"],
  ];
  for (const [texto, motivo] of casos) assert.equal(motivoDePase(texto), motivo, texto);
});

test("lo básico lo contesta el asistente", () => {
  for (const t of [
    "Hola, buenas tardes", "¿Qué hacen ustedes?", "¿Sirve para una empresa de limpieza?", "Tengo un hotel de 20 habitaciones, ¿me sirve?",
    "¿Cómo reservo la llamada?", "¿Cuánto dura la llamada?", "¿Cuánto tiempo toma la primera reunión?", "¿Mis empleadas necesitan instalar algo?", "What do you do?",
  ]) assert.equal(motivoDePase(t), null, t);
});

test("la baja es todo el mensaje, no una palabra suelta", () => {
  for (const t of ["BAJA", "Stop.", "no me escriban más", "quiero darme de baja, gracias"]) assert.ok(pideBajaWhatsApp(t), t);
  for (const t of ["quiero dar de baja a un empleado", "la temporada baja me tiene mal", "¿puedo parar el servicio?"]) assert.ok(!pideBajaWhatsApp(t), t);
});

test("una respuesta con dinero, promesas, datos de contacto, clientes o enlaces ajenos no sale", () => {
  for (const t of [
    "Cuesta $200.000 al mes", "Son 200 mil pesos", "La primera llamada es gratis", "Te garantizamos resultados", "Subirás un 30%",
    "Escríbenos a hola@calidev.dev", "Llama al 300 123 4567", "Trabajamos con el hotel Ficticorp", "Mira https://otraweb.com/x", "Entra a servicios-falsos.co",
    "x".repeat(701),
  ]) assert.ok(problemaDeRespuesta(t), t.slice(0, 60));
  for (const t of [
    "Organiza los turnos y los pagos a tu equipo. ¿Cuántas personas mandas al día?",
    "Puedes reservar la llamada de 30 minutos en https://calidev.dev/agendar.", "Es para hoteles de menos de 50 habitaciones.",
  ]) assert.equal(problemaDeRespuesta(t), null, t);
});

test("reconoce el idioma de las frases fijas", () => {
  assert.ok(esIngles("Hello, what do you do?"));
  assert.ok(!esIngles("Hola, ¿qué hacen?"));
  assert.ok(!esIngles("👍"));
});
