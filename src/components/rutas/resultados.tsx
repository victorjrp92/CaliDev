import Image from "next/image";

/** Las tres cifras de Deisy, justo debajo del video. */
export function Resultados() {
  return (
    <section className="resultados" id="resultados" aria-label="Resultados de una clienta">
      <div className="resultados-quien">
        <Image src="/rutas/deisy.webp" width={56} height={56} alt="" loading="eager" />
        <p><b>Deisy Moncayo</b> dirige LimpiaExpress, una empresa de limpieza en Cali.</p>
      </div>
      <dl>
        <div>
          <dt>trabajadoras</dt>
          <dd><small>de</small> 10 <small>a</small> 33</dd>
        </div>
        <div>
          <dt>de ingresos</dt>
          <dd>+160 %</dd>
        </div>
        <div>
          <dt>horas de trabajo al día</dt>
          <dd><small>de</small> 15 <small>a</small> 9</dd>
        </div>
      </dl>
    </section>
  );
}
