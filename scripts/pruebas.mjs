/**
 * Corre todas las pruebas: `npm test`, o solo algunas: `npm test -- flujos cobros`.
 *
 * Cada archivo corre con su propia base Postgres local, vacía y en memoria
 * (PGlite), que se borra al terminar. Nunca usa la base real: aunque haya un
 * SUPABASE_DB_URL en el entorno, aquí se reemplaza.
 */
import { spawn } from "node:child_process";
import { globSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { availableParallelism } from "node:os";
import { fileURLToPath } from "node:url";

const YO = fileURLToPath(import.meta.url);
const TOPE_MS = 120_000;

if (process.argv[2] === "--base") {
  const { PGlite } = await import("@electric-sql/pglite");
  const { PGLiteSocketServer } = await import("@electric-sql/pglite-socket");
  const servidor = new PGLiteSocketServer({ db: await PGlite.create(), port: Number(process.argv[3]), host: "127.0.0.1", maxConnections: 20 });
  await servidor.start();
  console.log("lista");
} else {
  await correrTodas(process.argv.slice(2));
}

async function correrTodas(filtros) {
  const archivos = globSync("src/**/*.test.ts")
    .map((f) => f.replaceAll("\\", "/"))
    .filter((f) => !filtros.length || filtros.some((x) => f.includes(x)))
    .sort();
  if (!archivos.length) {
    console.error("Ninguna prueba coincide con:", filtros.join(", "));
    process.exit(1);
  }
  const cola = [...archivos];
  const fallos = [];
  const obrero = async () => {
    for (let f = cola.shift(); f; f = cola.shift()) if (!(await correr(f))) fallos.push(f);
  };
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, obrero));
  console.log(fallos.length ? `\nFallan ${fallos.length} de ${archivos.length}:\n  ${fallos.join("\n  ")}` : `\nPasan los ${archivos.length} archivos de pruebas.`);
  process.exit(fallos.length ? 1 : 0);
}

function puertoLibre() {
  return new Promise((listo, mal) => {
    const s = createServer().once("error", mal);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => listo(port));
    });
  });
}

async function correr(archivo) {
  const inicio = Date.now();
  const puerto = await puertoLibre();
  const base = spawn(process.execPath, [YO, "--base", String(puerto)], { stdio: ["ignore", "pipe", "inherit"] });
  try {
    await new Promise((listo, mal) => {
      base.stdout.once("data", listo);
      base.once("exit", (c) => mal(new Error(`La base de prueba no arrancó (código ${c}).`)));
    });
    const { codigo, salida } = await probar(archivo, puerto);
    console.log(`${codigo === 0 ? "bien" : "MAL "} ${archivo} (${Math.round((Date.now() - inicio) / 1000)} s)`);
    if (codigo !== 0) console.log(salida);
    return codigo === 0;
  } catch (e) {
    console.log(`MAL  ${archivo}: ${e.message}`);
    return false;
  } finally {
    base.kill();
  }
}

function probar(archivo, puerto) {
  const tsx = createRequire(import.meta.url).resolve("tsx/cli");
  return new Promise((listo) => {
    const p = spawn(process.execPath, [tsx, "--test", "--test-force-exit", archivo], {
      env: {
        ...process.env,
        SUPABASE_DB_URL: `postgres://postgres:postgres@127.0.0.1:${puerto}/postgres`,
        DB_MAX_CONEXIONES: "1",
        CRM_JWT_SECRET: "solo-para-pruebas-".repeat(3),
        // Ninguna prueba debe poder cobrar ni escribirle a nadie.
        STRIPE_SECRET_KEY: "sk_test_pruebas",
        STRIPE_WEBHOOK_SECRET: "whsec_pruebas",
        RESEND_API_KEY: "",
      },
    });
    let salida = "";
    const tope = setTimeout(() => {
      salida += `\nPasó el tope de ${TOPE_MS / 1000} s.`;
      p.kill();
    }, TOPE_MS);
    p.stdout.on("data", (d) => (salida += d));
    p.stderr.on("data", (d) => (salida += d));
    p.on("close", (codigo) => {
      clearTimeout(tope);
      listo({ codigo, salida });
    });
  });
}
