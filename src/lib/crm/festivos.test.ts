import assert from "node:assert/strict";
import { test } from "node:test";
import { esHabil, festivos, masDiasHabiles, masHorasHabiles } from "./festivos";

test("festivos de Colombia en 2026 y 2027, con puentes y Semana Santa", () => {
  assert.deepEqual([...festivos(2026)].sort(), [
    "2026-01-01", "2026-01-12", "2026-03-23", "2026-04-02", "2026-04-03", "2026-05-01", "2026-05-18", "2026-06-08", "2026-06-15",
    "2026-06-29", "2026-07-20", "2026-08-07", "2026-08-17", "2026-10-12", "2026-11-02", "2026-11-16", "2026-12-08", "2026-12-25",
  ]);
  for (const d of ["2027-01-11", "2027-03-22", "2027-03-25", "2027-03-26", "2027-05-10", "2027-05-31", "2027-06-07", "2027-07-05", "2027-08-16", "2027-10-18", "2027-11-01", "2027-11-15"]) {
    assert.ok(festivos(2027).has(d), d);
  }
  assert.equal(esHabil("2026-12-28"), true);
  assert.equal(esHabil("2026-12-27"), false);
});

test("24 horas hábiles: no cuentan el fin de semana ni el puente", () => {
  const mas24 = (t: string) => masHorasHabiles(new Date(`${t}:00-05:00`), 24).toISOString();
  const col = (t: string) => new Date(`${t}:00-05:00`).toISOString();
  assert.equal(mas24("2026-12-28T10:00"), col("2026-12-29T10:00"), "lunes → martes");
  assert.equal(mas24("2027-01-15T10:00"), col("2027-01-18T10:00"), "viernes → lunes");
  assert.equal(mas24("2027-01-08T10:00"), col("2027-01-12T10:00"), "viernes de puente → martes");
  assert.equal(mas24("2026-12-26T15:00"), col("2026-12-29T00:00"), "sábado: empieza a contar el lunes a las 0:00");
  assert.equal(mas24("2026-12-24T22:00"), col("2026-12-28T22:00"), "Nochebuena a las 22:00: Navidad y fin de semana no cuentan");
  assert.equal(masDiasHabiles("2026-12-24", 5), "2027-01-04");
});
