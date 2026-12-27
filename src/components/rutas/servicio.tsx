import type { ReactNode } from "react";
import type { ColorVia } from "@/lib/rutas/problemas";

type Props = {
  color: ColorVia;
  titulo: string;
  gancho: string;
  incluye: string[];
  /** Palabras con las que el buscador de preguntas llega aquí. */
  claves: string;
  figura: ReactNode;
  children: ReactNode;
};

/** Un servicio: su estación, lo que resuelve y lo que incluye (plegado en el celular). */
export function Servicio({ color, titulo, gancho, incluye, claves, figura, children }: Props) {
  return (
    <article className="servicio" data-color={color}>
      <div className="servicio-texto" data-responde="" data-ancla="servicios" data-claves={claves}>
        <h3><i className="est" />{titulo}</h3>
        <p className="gancho">{gancho}</p>
        <p>{children}</p>
        <details className="incluye" open>
          <summary>Ver qué incluye</summary>
          <ul>
            {incluye.map((punto) => (
              <li key={punto}>{punto}</li>
            ))}
          </ul>
        </details>
      </div>
      {figura}
    </article>
  );
}
