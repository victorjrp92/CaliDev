import type { Producto } from "./productos";

/**
 * Lo que se decide sin modelo: a qué correo se puede escribir y cuánto se
 * parece la empresa a un cliente. El modelo solo lee las que pasan de aquí.
 */
export const UMBRAL = 45;

const GENERICO = /^(info|informacion|contacto|contactenos|contactanos|comercial|ventas|servicio|servicios|servicioalcliente|serviciocliente|servicio\.?cliente|atencion|atencionalcliente|gerencia|administracion|admin|hola|hello|oficina|cotizaciones|mercadeo)([._-]?(cali|bogota|medellin|pereira|bucaramanga|barranquilla|cartagena|colombia|col|co))?\d{0,4}$/;
const NO_ESCRIBIR = /selecc|hv|hojasdevida|talento|humana|rrhh|empleo|juridic|legal|notifica|datos|habeas|soporte|webmaster|factura|cartera|contab|denuncia|noreply|no-reply|agencia|hosting|web/;
const GRATIS = /^(gmail|hotmail|outlook|yahoo|live|icloud)\./;
const plano = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Solo correos que la empresa publica para que le escriban: de su dominio y de
 * área (info@, comercial@…), o de gmail y similares si llevan el nombre del
 * negocio. El de una persona con nombre es dato personal (Ley 1581) y no se usa.
 */
export function elegirCorreo(correos: string[], dominio: string, nombre: string): string | null {
  const marca = dominio.split(".")[0];
  const palabras = nombre.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().split(/[^a-z0-9]+/).filter((p) => p.length >= 5 && !/^(empresa|limpieza|servicio|servicios|aseo|mantenimiento|colombia|bogota|medellin|construcciones|constructora)$/.test(p));
  const delNegocio = (local: string) => plano(local).includes(plano(marca)) || palabras.some((p) => plano(local).includes(p));
  const nota = (c: string) => {
    const [local, casa] = c.split("@");
    if (NO_ESCRIBIR.test(local) && !delNegocio(local)) return 0;
    if (casa === dominio || casa.endsWith(`.${dominio}`) || casa.split(".")[0] === marca) return GENERICO.test(local) || delNegocio(local) ? 2 : 0;
    return GRATIS.test(casa) && delNegocio(local) ? 1 : 0;
  };
  return correos.map((c) => [c, nota(c)] as const).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

/** `texto` null = no tiene web. `ajuste` es lo aprendido de los vendedores para esa categoría. */
export type Datos = { nombre: string; texto: string | null; categoria: string | null; resenas: number; calificacion: number | null; ajuste?: number };

export function calificar(p: Producto, d: Datos): { puntos: number; razones: string[] } {
  const t = (d.texto ?? "").toLowerCase();
  let puntos = 0;
  const razones: string[] = [];
  const suma = (n: number, razon: string) => {
    puntos += n;
    razones.push(razon);
  };
  if (p.excluir?.test(d.nombre)) suma(-100, "es de una cadena");
  if (d.categoria && p.ajena.test(d.categoria)) suma(-50, `Google la tiene como «${d.categoria}»`);
  else if (d.categoria && p.categoria.test(d.categoria)) suma(25, "es del sector");
  if (p.nota) {
    const nota = d.calificacion === null ? "no tiene nota" : `tiene ${d.calificacion.toFixed(1).replace(".", ",")}`;
    const cumple = d.calificacion !== null && d.calificacion >= p.nota.min && d.calificacion <= p.nota.max && d.resenas >= p.nota.resenas;
    suma(cumple ? 25 : -100, `${nota} en Google con ${d.resenas} reseñas`);
  } else if (d.resenas >= 10) suma(10, `tiene ${d.resenas} reseñas en Google`);
  if (d.texto === null) suma(15, "no tiene página web");
  for (const [patron, veces, n, razon] of p.senales) if ((t.match(patron) ?? []).length >= veces) suma(n, razon);
  if ((t.match(/carrito|añadir al carro|agregar al carrito|comprar ahora/g) ?? []).length >= 2) suma(-30, "vende productos en línea");
  if (d.ajuste) suma(d.ajuste, d.ajuste > 0 ? `los vendedores consiguen interés en «${d.categoria}»` : `los vendedores descartan casi siempre «${d.categoria}»`);
  return { puntos, razones };
}
