import Image from "next/image";
import type { ConIdioma } from "@/lib/rutas/idioma";

type Props = ConIdioma & {
  foto: string;
  nombre: string;
  /** Cargo en la empresa, igual en los dos idiomas. */
  cargo: string;
  /** Qué hace por el cliente, en una frase. */
  papel: string;
  trayectoria: string[];
  children: string;
};

/** Retrato con su papel y la trayectoria plegada. */
export function Retrato({ idioma, foto, nombre, cargo, papel, trayectoria, children }: Props) {
  return (
    <figure className="retrato">
      <Image src={foto} width={720} height={900} sizes="(max-width: 900px) 95vw, 405px" alt={idioma === "es" ? `Retrato de ${nombre}` : `Portrait of ${nombre}`} />
      <figcaption>
        <h3>{nombre}</h3>
        <p className="cargo">{cargo}</p>
        <p><b>{papel}</b> {children}</p>
        <details className="trayectoria">
          <summary>{idioma === "es" ? "Conoce su trayectoria" : "See their experience"}</summary>
          <ul>
            {trayectoria.map((punto) => (
              <li key={punto}>{punto}</li>
            ))}
          </ul>
        </details>
      </figcaption>
    </figure>
  );
}
