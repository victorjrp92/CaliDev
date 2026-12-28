import { test } from "node:test";
import assert from "node:assert/strict";
import { horariosAgendaPublica } from "./libres";

const dias = (ahora: string) => [...new Set(horariosAgendaPublica(new Date(ahora)).map((h) => h.id.slice(0, 10)))];

test("la agenda pública no ofrece el 25 de diciembre ni el 1 de enero", () => {
  assert.deepEqual(dias("2026-12-24T18:00:00Z"), ["2026-12-30", "2026-12-31", "2027-01-06", "2027-01-07"]);
});

test("los cierra todos los años, y los demás días siguen igual", () => {
  // En 2030 y 2031 los dos caen en miércoles, que también es día de agenda.
  assert.deepEqual(dias("2030-12-23T18:00:00Z"), ["2030-12-26", "2030-12-27", "2031-01-02", "2031-01-03"]);
  assert.deepEqual(dias("2030-03-04T12:00:00Z"), ["2030-03-06", "2030-03-07", "2030-03-08", "2030-03-13", "2030-03-14", "2030-03-15"]);
});
