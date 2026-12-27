import { variables } from "@/lib/rutas/variables";

/** Los tres pasos de Seiri, dibujados. `seiri.ts` los pone en marcha al llegar a ellos. */
export function SeiriPasos() {
  return (
    <ol className="seiri-pasos" id="seiri-pasos">
      <li>
        <svg viewBox="24 14 264 122" aria-hidden="true">
          <g className="sobras">
            <rect x="24" y="84" width="26" height="18" rx="4" transform="rotate(-14 37.0 93.0)" style={variables({ "--i": 0 })} />
            <rect x="150" y="30" width="30" height="18" rx="4" transform="rotate(12 165.0 39.0)" style={variables({ "--i": 1 })} />
            <rect x="166" y="68" width="22" height="22" rx="4" transform="rotate(28 177.0 79.0)" style={variables({ "--i": 2 })} />
            <rect x="262" y="92" width="28" height="18" rx="4" transform="rotate(-20 276.0 101.0)" style={variables({ "--i": 3 })} />
            <rect x="62" y="118" width="30" height="16" rx="4" transform="rotate(8 77.0 126.0)" style={variables({ "--i": 4 })} />
          </g>
          <circle className="pieza" cx="70" cy="38" r="15" stroke="#FFFFFF" />
          <circle className="pieza" cx="214" cy="112" r="15" stroke="#FF7A33" />
          <circle className="pieza" cx="120" cy="104" r="15" stroke="#FFC22E" />
          <circle className="pieza" cx="236" cy="42" r="15" stroke="#7E97FF" />
        </svg>
        <div>
          <h3><i>1</i>Quitamos lo que sobra</h3>
          <p>Tareas repetidas, papeles y pasos que no ayudan.</p>
        </div>
      </li>
      <li>
        <svg viewBox="28 14 264 122" aria-hidden="true">
          <circle className="pieza" cx="48" cy="75" r="15" stroke="#FFFFFF" style={variables({ "--x": "22px", "--y": "-37px", "--i": 0 })} />
          <circle className="pieza" cx="116" cy="75" r="15" stroke="#FF7A33" style={variables({ "--x": "98px", "--y": "37px", "--i": 1 })} />
          <circle className="pieza" cx="184" cy="75" r="15" stroke="#FFC22E" style={variables({ "--x": "-64px", "--y": "29px", "--i": 2 })} />
          <circle className="pieza" cx="252" cy="75" r="15" stroke="#7E97FF" style={variables({ "--x": "-16px", "--y": "-33px", "--i": 3 })} />
        </svg>
        <div>
          <h3><i>2</i>Ordenamos lo que queda</h3>
          <p>Todo en un solo lugar y fácil de encontrar.</p>
        </div>
      </li>
      <li>
        <svg viewBox="34 14 264 122" aria-hidden="true">
          <path
            className="lazo"
            pathLength="100"
            d="M75 40H225A35 35 0 0 1 225 110H75A35 35 0 0 1 75 40Z"
          />
          <path
            className="tren"
            pathLength="100"
            d="M75 40H225A35 35 0 0 1 225 110H75A35 35 0 0 1 75 40Z"
          />
          <circle className="pieza" cx="110" cy="40" r="15" stroke="#FFFFFF" />
          <circle className="pieza" cx="190" cy="40" r="15" stroke="#FF7A33" />
          <circle className="pieza" cx="190" cy="110" r="15" stroke="#FFC22E" />
          <circle className="pieza" cx="110" cy="110" r="15" stroke="#7E97FF" />
        </svg>
        <div>
          <h3><i>3</i>Hacemos que se mantenga funcionando</h3>
          <p>El sistema cuida el orden aunque tú no estés.</p>
        </div>
      </li>
    </ol>
  );
}
