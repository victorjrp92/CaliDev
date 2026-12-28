import { Semana } from "@/components/rutas/semana";
import type { ConIdioma } from "@/lib/rutas/idioma";
import { variables } from "@/lib/rutas/variables";

/** Horas de trabajo de Deisy, de lunes a domingo. */
const ANTES = [15, 15, 15, 15, 15, 15, 15];
const HOY = [9, 9, 9, 9, 9, 0, 4.5];

const TEXTO = {
  es: {
    antes: "Antes",
    hoy: "Hoy",
    equipo: "Más del triple de trabajadoras",
    equipoTexto: "El equipo pasó de 10 a 33 personas.",
    ingresos: "160 % más ingresos",
    ingresosTexto: "Por cada 100 pesos que entraban antes, hoy entran 260.",
    horas: "Seis horas más para ella cada día",
    horasTexto: "Antes trabajaba los siete días. Hoy descansa el sábado y la mitad del domingo.",
    dias: ["L", "M", "M", "J", "V", "S", "D"],
  },
  en: {
    antes: "Before",
    hoy: "Today",
    equipo: "More than triple the workers",
    equipoTexto: "The team grew from 10 to 33 people.",
    ingresos: "160% more revenue",
    ingresosTexto: "For every 100 pesos that came in before, 260 come in today.",
    horas: "Six more hours for herself every day",
    horasTexto: "She used to work seven days a week. Now she has Saturday and half of Sunday off.",
    dias: ["M", "T", "W", "T", "F", "S", "S"],
  },
};

/** Las tres cifras del caso, dibujadas a escala. */
export function Logros({ idioma }: ConIdioma) {
  const t = TEXTO[idioma];
  return (
    <div className="logros">
      <div className="logro">
        <h3>{t.equipo}</h3>
        <p>{t.equipoTexto}</p>
        <div className="cotejo" aria-hidden="true">
          <span>{t.antes}</span>
          <b className="gente" style={variables({ "--c": 10, "--f": 1 })} />
          <span>{t.hoy}</span>
          <b className="gente hoy" style={variables({ "--c": 11, "--f": 3 })} />
        </div>
      </div>
      <div className="logro">
        <h3>{t.ingresos}</h3>
        <p>{t.ingresosTexto}</p>
        <div className="cotejo" aria-hidden="true">
          <span>{t.antes}</span>
          <b className="plata" style={variables({ "--n": 100 })} />
          <span>{t.hoy}</span>
          <b className="plata hoy" style={variables({ "--n": 260 })} />
        </div>
      </div>
      <div className="logro">
        <h3>{t.horas}</h3>
        <p>{t.horasTexto}</p>
        <div className="cotejo semanas" aria-hidden="true">
          <span>{t.antes}</span>
          <Semana horas={ANTES} />
          <span>{t.hoy}</span>
          <Semana horas={HOY} hoy />
          <span />
          <b className="dias">
            {t.dias.map((dia, i) => (
              <u key={i}>{dia}</u>
            ))}
          </b>
        </div>
      </div>
    </div>
  );
}
