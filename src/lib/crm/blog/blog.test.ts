import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "@/lib/db";
import type { Actor } from "../actor";
import { usarModelo } from "../agentes/modelo";
import { LLENO, redactarBlog } from "../agentes/redactor";
import { asegurarEsquema } from "../esquema";
import { crearUsuario } from "../usuarios";
import { problemasDeArticulo } from "./articulo";
import { articuloPorId, descartarArticulo, editarArticulo, publicarArticulo, retirarArticulo } from "./articulos";
import { limpiarPalabras, usarBuscador } from "./palabras";

/**
 * El blog: elegir temas de búsquedas reales, escribir sin inventar y que solo
 * una persona publique. Google y el modelo son falsos; la base es de verdad.
 *   DB_MAX_CONEXIONES=1 SUPABASE_DB_URL=… CRM_JWT_SECRET=… npx tsx --test src/lib/crm/blog/blog.test.ts
 */
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
let n = 0;
const codigo = (estado: number, c: string) => (e: unknown) => {
  const x = e as { estado?: number; codigo?: string };
  return x.estado === estado && x.codigo === c;
};
const PALABRA = `cuadro de turnos ${s}`;
const parrafo = "Escribe primero los servicios de la semana y después quién los puede cubrir. Rosa va el lunes y Marta la reemplaza si algo pasa. ";
// Sin «tú» ni «usted»: el agente rota de producto y no todos tratan igual al lector.
const bueno = (palabra: string) => ({
  titulo: `El ${palabra} en seis pasos`,
  descripcion: "Una plantilla para copiar y los pasos para llenarla, con lo que haces cuando alguien falta. Sirve en papel o en Excel.",
  etiquetas: ["turnos"],
  cuerpo: `Un ${palabra} dice quién trabaja, dónde y a qué hora.\n\n${["Lo que necesitas", "Cómo llenarlo", "Cuándo ya no alcanza"].map((t) => `## ${t}\n\n${parrafo.repeat(10)}`).join("\n\n")}`,
});

async function persona(rol: "dueno" | "vendedor"): Promise<Actor> {
  const { usuario } = await crearUsuario(null, { nombre: "Marta Blog", correo: `bl${++n}+${s}@prueba.dev`, tipo: "humano", rol });
  return { usuario, origen: "ui", alcances: null, claveId: null };
}

test("de la lista de Google quedan búsquedas útiles, sin repetir y sin marcas ajenas", () => {
  assert.deepEqual(
    limpiarPalabras([
      { keyword: "bitacora de obra", search_volume: 590 },
      { keyword: "bitácora de obra", search_volume: 590 },
      { keyword: "avance de obra jaramillo mora", search_volume: 900 },
      { keyword: "control de obra", search_volume: 10 },
      { keyword: "residente de obra", search_volume: 720 },
      { keyword: "sin volumen", search_volume: null },
    ]),
    [{ palabra: "residente de obra", volumen: 720 }, { palabra: "bitácora de obra", volumen: 590 }],
  );
});

test("un artículo que inventa cifras, leyes, clientes o enlaces no pasa", () => {
  const a = bueno("cuadro de turnos");
  assert.deepEqual(problemasDeArticulo(a, "cuadro de turnos", "tú"), []);
  const con = (extra: string) => problemasDeArticulo({ ...a, cuerpo: `${a.cuerpo}\n\n${extra}` }, "cuadro de turnos", "tú");
  for (const malo of [
    "El 40 % de las empresas pierde horas.", "Según un estudio, nadie lo hace.", "La ley exige pagar la hora extra.", "El artículo 161 lo dice.",
    "Nuestros clientes ahorran tiempo.", "Mira [esta guía](https://otro.co).", "<script>alert(1)</script>", "Usa ServiNomic.", "Hoy — más que nunca — importa.", "Usted debe revisarlo.",
  ]) assert.equal(con(malo).length > 0, true, malo);
  assert.deepEqual(con("Tu potencial y tus clientes importan."), [], "«potencial» y «tus clientes» son español corriente");
  assert.ok(problemasDeArticulo({ ...a, titulo: "Cómo organizar a tu gente" }, "cuadro de turnos", "tú").length);
});

test("el agente investiga, escribe un borrador y se detiene cuando hay dos esperando; publicar es de una persona", async () => {
  await asegurarEsquema();
  await sql`UPDATE crm_articulos SET estado = 'descartado' WHERE estado IN ('tema', 'borrador')`;
  // Dentro de dos meses: lo que otra corrida investigó hoy en esta misma base ya no cuenta.
  const luego = new Date(Date.now() + 60 * 864e5);
  let busquedas = 0;
  usarBuscador(async () => ({ palabras: [{ palabra: `${PALABRA} n${++busquedas}`, volumen: 210 }, { palabra: `${PALABRA} m${busquedas}`, volumen: 90 }], costo: 0.09 }));
  let intento = 0;
  usarModelo(async (prompt) => {
    const palabras = [...prompt.matchAll(new RegExp(`${PALABRA} [nm]\\d+`, "g"))].map((m) => m[0]);
    if (prompt.startsWith("Eliges temas")) return { temas: [...palabras.map((palabra) => ({ palabra, tema: "Una plantilla para hoy" })), { palabra: "la que inventó el modelo", tema: "x" }] };
    // El primer intento trae una cifra inventada: tiene que corregirla, no salir así.
    return intento++ === 0 ? { ...bueno(palabras[0]), cuerpo: `${bueno(palabras[0]).cuerpo}\n\nEl 40 % falla.` } : bueno(palabras[0]);
  });
  try {
    const una = await redactarBlog(luego);
    assert.ok(una.articulo, una.pausa ?? "");
    assert.equal(una.temas, 2, "solo entran palabras que venían de Google");
    assert.equal(una.costo_usd, 0.09);
    assert.equal(intento, 2);
    for (let i = 1; i < LLENO; i++) assert.ok((await redactarBlog(luego)).articulo);
    const llena = await redactarBlog(luego);
    assert.equal(llena.articulo, null);
    assert.match(llena.pausa ?? "", /esperando revisión/);

    const id = una.articulo.id;
    const [dueno, vende] = [await persona("dueno"), await persona("vendedor")];
    const borrador = await articuloPorId(dueno, id);
    assert.equal(borrador.estado, "borrador");
    assert.equal(borrador.volumen, 210);
    assert.match(borrador.cuerpo ?? "", /\n---\n\n[^]*\]\(/, "cierra con el párrafo fijo del producto");
    assert.doesNotMatch(borrador.cuerpo ?? "", /40 %/);

    await assert.rejects(publicarArticulo(vende, id), codigo(403, "sin_permiso"));
    await editarArticulo(vende, id, { titulo: "Título corregido", descripcion: "Resumen", cuerpo: "Texto" });
    const publicado = await publicarArticulo(dueno, id);
    assert.equal(publicado.estado, "publicado");
    assert.equal(publicado.titulo, "Título corregido");
    await assert.rejects(editarArticulo(dueno, id, { titulo: "x", descripcion: "x", cuerpo: "x" }), codigo(409, "ya_cambio"));
    await assert.rejects(descartarArticulo(dueno, id), codigo(409, "ya_cambio"));
    await retirarArticulo(dueno, id);
    const otra = await publicarArticulo(dueno, id);
    assert.equal(String(otra.publicado_at), String(publicado.publicado_at), "volver a publicar conserva la fecha");
    await retirarArticulo(dueno, id);
    assert.equal((await descartarArticulo(vende, id)).estado, "descartado");
  } finally {
    usarBuscador(null);
    usarModelo(null);
  }
});
