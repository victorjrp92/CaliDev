import assert from "node:assert/strict";
import { test } from "node:test";
import { lapso } from "./textos";

test("lapso: minutos, horas y días, hacia abajo", () => {
  const t = Date.parse("2026-12-28T12:00:00Z");
  const hace = (min: number) => lapso(new Date(t - min * 60_000), new Date(t));
  assert.deepEqual([0, 1, 59, 60, 119, 47 * 60, 48 * 60, 71 * 60].map(hace), ["1 min", "1 min", "59 min", "1 h", "1 h", "47 h", "2 d", "2 d"]);
});
