import type { ReactNode } from "react";
import type { ConIdioma } from "@/lib/rutas/idioma";
import type { ColorVia } from "@/lib/rutas/problemas";

type Props = ConIdioma & {
  color: ColorVia;
  titulo: string;
  gancho: string;
  texto: string;
  incluye: string[];
  /** Palabras con las que el buscador de preguntas llega aquí. */
  claves: string;
  figura: ReactNode;
};

/** Un servicio: su estación, lo que resuelve y lo que incluye (plegado en el celular). */
export function Servicio({ idioma, color, titulo, gancho, texto, incluye, claves, figura }: Props) {
  return (
    <article className="servicio" data-color={color}>
      <div className="servicio-texto" data-responde="" data-ancla="servicios" data-claves={claves}>
        <h3><i className="est" />{titulo}</h3>
        <p className="gancho">{gancho}</p>
        <p>{texto}</p>
        <details className="incluye" open>
          <summary>{idioma === "es" ? "Ver qué incluye" : "See what's included"}</summary>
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
