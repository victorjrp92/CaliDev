import { Semana } from "@/components/rutas/semana";
import { variables } from "@/lib/rutas/variables";

/** Horas de trabajo de Deisy, de lunes a domingo. */
const ANTES = [15, 15, 15, 15, 15, 15, 15];
const HOY = [9, 9, 9, 9, 9, 0, 4.5];
const DIAS = ["L", "M", "M", "J", "V", "S", "D"];

/** Las tres cifras del caso, dibujadas a escala. */
export function Logros() {
  return (
    <div className="logros">
      <div className="logro">
        <h3>Más del triple de trabajadoras</h3>
        <p>El equipo pasó de 10 a 33 personas.</p>
        <div className="cotejo" aria-hidden="true">
          <span>Antes</span>
          <b className="gente" style={variables({ "--c": 10, "--f": 1 })} />
          <span>Hoy</span>
          <b className="gente hoy" style={variables({ "--c": 11, "--f": 3 })} />
        </div>
      </div>
      <div className="logro">
        <h3>160 % más ingresos</h3>
        <p>Por cada 100 pesos que entraban antes, hoy entran 260.</p>
        <div className="cotejo" aria-hidden="true">
          <span>Antes</span>
          <b className="plata" style={variables({ "--n": 100 })} />
          <span>Hoy</span>
          <b className="plata hoy" style={variables({ "--n": 260 })} />
        </div>
      </div>
      <div className="logro">
        <h3>Seis horas más para ella cada día</h3>
        <p>Antes trabajaba los siete días. Hoy descansa el sábado y la mitad del domingo.</p>
        <div className="cotejo semanas" aria-hidden="true">
          <span>Antes</span>
          <Semana horas={ANTES} />
          <span>Hoy</span>
          <Semana horas={HOY} hoy />
          <span />
          <b className="dias">
            {DIAS.map((dia, i) => (
              <u key={i}>{dia}</u>
            ))}
          </b>
        </div>
      </div>
    </div>
  );
}
