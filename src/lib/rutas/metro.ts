/** Trazos de mapa de metro: codos a 45° redondeados y nudos. */

export type Punto = [x: number, y: number];

const NS = "http://www.w3.org/2000/svg";

/** Añade un trazo al dibujo. */
export function trazo(
  dibujo: SVGElement,
  d: string,
  color: string,
  grosor: number,
  mas: Record<string, string> = {},
): SVGPathElement {
  const camino = document.createElementNS(NS, "path");
  const atributos = {
    d,
    fill: "none",
    stroke: color,
    "stroke-width": String(grosor),
    "stroke-linejoin": "round",
    "stroke-linecap": "butt",
    ...mas,
  };
  for (const [nombre, valor] of Object.entries(atributos)) camino.setAttribute(nombre, valor);
  dibujo.appendChild(camino);
  return camino;
}

/** Une los puntos y redondea cada codo con el radio pedido, o con lo que quepa. */
export function linea(puntos: Punto[], radio: number): string {
  let d = `M${puntos[0][0]} ${puntos[0][1]}`;
  for (let i = 1; i < puntos.length - 1; i++) {
    const [a, b, c] = [puntos[i - 1], puntos[i], puntos[i + 1]];
    const antes = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const despues = Math.hypot(c[0] - b[0], c[1] - b[1]);
    const q = Math.min(radio, antes / 2, despues / 2);
    if (!q) continue;
    const entra = [b[0] + ((a[0] - b[0]) / antes) * q, b[1] + ((a[1] - b[1]) / antes) * q];
    const sale = [b[0] + ((c[0] - b[0]) / despues) * q, b[1] + ((c[1] - b[1]) / despues) * q];
    d += `L${entra[0]} ${entra[1]}Q${b[0]} ${b[1]} ${sale[0]} ${sale[1]}`;
  }
  const fin = puntos[puntos.length - 1];
  return `${d}L${fin[0]} ${fin[1]}`;
}

type Nudo = {
  de: Punto;
  a: Punto;
  ancho: number;
  alto: number;
  grosor: number;
  color: string;
  fondo: string;
  /** Cambia la forma, para que cada problema tenga su propio enredo. */
  semilla: number;
};

/** La misma línea cruzándose varias veces por encima de sí misma. */
export function nudo(dibujo: SVGElement, { de, a, ancho, alto, grosor, color, fondo, semilla }: Nudo): void {
  const N = 260;
  const PASO = 6;
  const vuelta = Math.PI * 2;
  const puntos: Punto[] = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const abre = Math.pow(Math.sin(Math.PI * t), 0.55);
    const enX = 0.36 * Math.sin(vuelta * (2 + (semilla % 2)) * t + 0.3) + 0.15 * Math.sin(vuelta * 5 * t + semilla);
    const enY = 0.4 * Math.sin(vuelta * 3 * t + semilla * 0.7) + 0.12 * Math.cos(vuelta * 4 * t);
    puntos.push([de[0] + (a[0] - de[0]) * t + ancho * abre * enX, de[1] + (a[1] - de[1]) * t + alto * abre * enY]);
  }
  const grupo = document.createElementNS(NS, "g");
  dibujo.appendChild(grupo);
  const tramo = (i: number, j: number) =>
    puntos
      .slice(Math.max(0, i), Math.min(N, j) + 1)
      .map(([x, y], k) => `${k ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`)
      .join("");
  // Cada tramo lleva debajo un borde del color del fondo: así se ve cuál pasa por encima.
  for (let i = 0; i < N; i += PASO) {
    trazo(grupo, tramo(i, i + PASO), fondo, grosor + 8);
    trazo(grupo, tramo(i - 3, i + PASO), color, grosor);
  }
}
