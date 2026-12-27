import { variables } from "@/lib/rutas/variables";

type Props = { horas: number[]; hoy?: boolean };

/** Una barra por día; su alto son las horas trabajadas. */
export function Semana({ horas, hoy = false }: Props) {
  return (
    <b className={hoy ? "semana hoy" : "semana"}>
      {horas.map((h, i) => (
        <i key={i} style={variables({ "--h": h })} />
      ))}
    </b>
  );
}
