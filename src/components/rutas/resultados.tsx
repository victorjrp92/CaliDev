import Image from "next/image";
import type { ConIdioma } from "@/lib/rutas/idioma";

const TEXTO = {
  es: {
    aria: "Resultados de una clienta",
    quien: " dirige LimpiaExpress, una empresa de limpieza en Cali.",
    trabajadoras: "trabajadoras",
    ingresos: "de ingresos",
    mas: "+160 %",
    horas: "horas de trabajo al día",
    de: "de",
    a: "a",
  },
  en: {
    aria: "One client's results",
    quien: " runs LimpiaExpress, a cleaning company in Cali, Colombia.",
    trabajadoras: "workers",
    ingresos: "revenue",
    mas: "+160%",
    horas: "hours of work a day",
    de: "from",
    a: "to",
  },
};

/** Las tres cifras de Deisy, justo debajo del video. */
export function Resultados({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  return (
    <section className="resultados" id="resultados" aria-label={t.aria}>
      <div className="resultados-quien">
        <Image src="/rutas/deisy.webp" width={56} height={56} alt="" loading="eager" />
        <p><b>Deisy Moncayo</b>{t.quien}</p>
      </div>
      <dl>
        <div>
          <dt>{t.trabajadoras}</dt>
          <dd><small>{t.de}</small> 10 <small>{t.a}</small> 33</dd>
        </div>
        <div>
          <dt>{t.ingresos}</dt>
          <dd>{t.mas}</dd>
        </div>
        <div>
          <dt>{t.horas}</dt>
          <dd><small>{t.de}</small> 15 <small>{t.a}</small> 9</dd>
        </div>
      </dl>
    </section>
  );
}
