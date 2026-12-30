import assert from "node:assert/strict";
import { test } from "node:test";
import { dispositivoDe, esRobot, fuenteDe } from "./fuente";

const PROPIOS = ["calidev.dev"];
const de = (ref: string, q = "") => {
  const r = fuenteDe(ref, q, PROPIOS);
  return r && [r.fuente, r.detalle];
};

test("reconoce de dónde llega cada visita", () => {
  assert.deepEqual(de(""), ["directo", null]);
  assert.deepEqual(de("https://www.google.com.co/"), ["buscador", "Google"]);
  assert.deepEqual(de("android-app://com.google.android.googlequicksearchbox/"), ["buscador", "Google"]);
  assert.deepEqual(de("https://duckduckgo.com/"), ["buscador", "duckduckgo.com"]);
  assert.deepEqual(de("https://l.instagram.com/?u=x"), ["red", "Instagram"]);
  assert.deepEqual(de("https://t.co/abc"), ["red", "X"]);
  assert.deepEqual(de("https://chatgpt.com/"), ["ia", "chatgpt.com"]);
  assert.deepEqual(de("https://gemini.google.com/app"), ["ia", "gemini.google.com"], "Gemini es IA aunque sea de Google");
  assert.deepEqual(de("https://mail.google.com/mail/u/0"), ["correo", null], "un correo abierto en Gmail no es una búsqueda");
  assert.deepEqual(de("https://www.elpais.com.co/nota"), ["referido", "elpais.com.co"]);
});

test("las marcas del enlace mandan sobre el sitio de origen", () => {
  assert.deepEqual(de("", "?utm_source=chatgpt.com"), ["ia", "chatgpt.com"]);
  assert.deepEqual(de("https://www.google.com/", "?gclid=1"), ["anuncio", "Google"]);
  assert.deepEqual(de("https://l.facebook.com/", "?utm_source=facebook&utm_medium=paid&utm_campaign=Aseo"), ["anuncio", "Aseo"]);
  assert.deepEqual(de("", "?utm_source=instagram&utm_medium=dm&c=abcdefghij"), ["red", "Instagram"]);
  assert.deepEqual(de("", "?c=abcdefghij"), ["red", "Instagram"]);
  assert.deepEqual(de("", "?fbclid=1"), ["red", "Facebook"]);
});

test("venir de una página nuestra no es una fuente", () => {
  assert.equal(de("https://calidev.dev/es"), null);
  assert.equal(de("https://www.calidev.dev/es", "?utm_source=instagram"), null);
  assert.deepEqual(de("https://calidev.dev.malo.com/"), ["referido", "calidev.dev.malo.com"]);
  assert.deepEqual(de("no-es-una-url"), ["directo", null]);
});

test("los robots no cuentan y las personas sí", () => {
  for (const ua of [
    "", "curl/8.4.0", "Googlebot/2.1 (+http://www.google.com/bot.html)",
    "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.1; +https://openai.com/gptbot)",
    "Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot",
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/120.0 Safari/537.36",
    "facebookexternalhit/1.1", "WhatsApp/2.23.20.0", "Mozilla/5.0 (compatible; AhrefsBot/7.0)",
  ]) assert.equal(esRobot(ua), true, ua);
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1";
  const instagram = `${iphone.replace(" Safari/604.1", "")} Instagram 312.0.0.0 (iPhone14,5; iOS 19_0)`;
  const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const tableta = "Mozilla/5.0 (Linux; Android 14; SM-X710) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
  const android = tableta.replace(" Safari", " Mobile Safari");
  for (const ua of [iphone, instagram, mac, tableta, android]) assert.equal(esRobot(ua), false, ua);
  assert.deepEqual([iphone, instagram, mac, tableta, android].map(dispositivoDe), ["movil", "movil", "computador", "tableta", "movil"]);
});
