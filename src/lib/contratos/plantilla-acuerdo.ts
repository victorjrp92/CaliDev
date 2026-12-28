import { ESTILO_CONTRATO } from "@/lib/contratos/estilo-contrato";

/**
 * El documento «Acuerdo de pago» que firma el cliente (7-dic-2026): qué debía,
 * el plan nuevo con sus fechas, el recargo si lo hay y qué pasa si una cuota
 * no se paga. Lo firma solo el cliente: Calidev lo propone, así que enviarlo
 * ya es su aceptación. Función pura (sin base de datos).
 */
export type DatosAcuerdo = {
  numero: number;
  fecha: string; // AAAA-MM-DD
  empresa: string;
  persona: string | null;
  moneda: "COP" | "EUR" | "USD";
  motivo: string;
  originales: { descripcion: string; valor: number; vence: string }[];
  plan: { valor: number; vence: string }[];
  totalOriginal: number;
  recargo: number;
  recargoPct: number | null;
  total: number;
  venceFirma: string; // AAAA-MM-DD
};

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
export const fechaLarga = (d: string) => `${Number(d.slice(8, 10))} de ${MESES[Number(d.slice(5, 7)) - 1]} de ${d.slice(0, 4)}`;

export function dinero(n: number, m: DatosAcuerdo["moneda"]): string {
  if (m === "COP") return `$ ${Math.round(n).toLocaleString("es-CO")}`;
  return new Intl.NumberFormat("es-CO", { style: "currency", currency: m, minimumFractionDigits: 2 }).format(n);
}

const ESTILO_ACUERDO = `
.contrato .acuerdo-tabla{width:100%;border-collapse:collapse;margin-top:10px;font-size:10.5pt}
.contrato .acuerdo-tabla th{text-align:left;font-family:var(--font-plex),monospace;font-size:8pt;letter-spacing:.12em;text-transform:uppercase;color:var(--gris);padding:6px 8px;border-bottom:1.5px solid var(--ink)}
.contrato .acuerdo-tabla td{padding:7px 8px;border-bottom:1px solid var(--linea)}
.contrato .acuerdo-tabla .der{text-align:right;font-family:var(--font-plex),monospace;font-variant-numeric:tabular-nums;white-space:nowrap}
.contrato .acuerdo-tabla tfoot td{font-weight:800;border-bottom:0}
.contrato .acuerdo-sec{margin-top:22px}
.contrato .acuerdo-sec h2{font-size:14pt}
.contrato .acuerdo-sec ol{margin:8px 0 0;padding-left:20px}
.contrato .acuerdo-sec li{margin-top:6px}
.contrato .acuerdo-nota{margin-top:10px;font-size:10pt;color:var(--gris)}
`;

export const tituloAcuerdo = (d: Pick<DatosAcuerdo, "numero" | "empresa">) => `Acuerdo de pago N.º ${d.numero} · ${d.empresa}`;

export function htmlAcuerdo(d: DatosAcuerdo): string {
  const quien = d.persona ? `${esc(d.persona)}, en nombre de <b>${esc(d.empresa)}</b>` : `<b>${esc(d.empresa)}</b>`;
  const filasOriginales = d.originales
    .map((o) => `<tr><td>${esc(o.descripcion)}</td><td>${esc(fechaLarga(o.vence))}</td><td class="der">${dinero(o.valor, d.moneda)}</td></tr>`)
    .join("");
  const filasPlan = d.plan
    .map((c, i) => `<tr><td>Cuota ${i + 1} de ${d.plan.length}</td><td>${esc(fechaLarga(c.vence))}</td><td class="der">${dinero(c.valor, d.moneda)}</td></tr>`)
    .join("");
  const recargo = d.recargo > 0
    ? `<li>Por el plazo adicional se suma un recargo de <b>${dinero(d.recargo, d.moneda)}</b>${d.recargoPct ? ` (${d.recargoPct.toLocaleString("es-CO")} % de lo adeudado)` : ""}, ya incluido en las cuotas de arriba.</li>`
    : `<li>El plazo adicional no tiene recargo: el total es el mismo que se debía.</li>`;
  return `<div class="contrato">
<style>${ESTILO_CONTRATO}${ESTILO_ACUERDO}</style>
<div class="top"><div class="marca">Cali<span>Dev</span></div><div class="fecha">${esc(fechaLarga(d.fecha))}<br>Acuerdo de pago N.º ${d.numero}</div></div>
<div class="titulo"><p class="eyebrow">Acuerdo de pago</p><h1>Más tiempo para pagar, por escrito</h1>
<p>${quien} acuerda con CaliDev un nuevo plan para pagar lo que está pendiente. Motivo: ${esc(d.motivo)}</p></div>

<div class="acuerdo-sec"><h2>1. Lo que estaba pendiente</h2>
<table class="acuerdo-tabla"><thead><tr><th>Concepto</th><th>Vencía</th><th class="der">Valor</th></tr></thead>
<tbody>${filasOriginales}</tbody><tfoot><tr><td colspan="2">Total pendiente</td><td class="der">${dinero(d.totalOriginal, d.moneda)}</td></tr></tfoot></table></div>

<div class="acuerdo-sec"><h2>2. El plan nuevo</h2>
<table class="acuerdo-tabla"><thead><tr><th>Cuota</th><th>Fecha límite</th><th class="der">Valor</th></tr></thead>
<tbody>${filasPlan}</tbody><tfoot><tr><td colspan="2">Total a pagar</td><td class="der">${dinero(d.total, d.moneda)}</td></tr></tfoot></table></div>

<div class="acuerdo-sec"><h2>3. Condiciones</h2><ol>
<li>Las fechas de este plan reemplazan las fechas de las cuotas de la sección 1. Todo lo demás del contrato o servicio original sigue igual.</li>
${recargo}
<li>Cada cuota se paga a más tardar en su fecha límite, por el medio de siempre. CaliDev confirmará cada pago recibido.</li>
<li>Si una cuota de este plan no se paga en su fecha, CaliDev podrá dar por terminado este acuerdo y cobrar el saldo pendiente completo.</li>
<li>Este acuerdo se firma en línea con un código enviado al correo de quien firma; la firma, la fecha, la IP y la huella del documento quedan registradas.</li>
</ol>
<p class="acuerdo-nota">Esta propuesta vale hasta el ${esc(fechaLarga(d.venceFirma))}. Si no se firma antes, las cuotas vuelven a sus fechas originales.</p></div>
</div>`;
}
