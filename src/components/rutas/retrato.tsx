import Image from "next/image";

type Props = {
  foto: string;
  nombre: string;
  /** Qué hace por el cliente, en una frase. */
  papel: string;
  trayectoria: string[];
  children: string;
};

/** Retrato con su papel y la trayectoria plegada. */
export function Retrato({ foto, nombre, papel, trayectoria, children }: Props) {
  return (
    <figure className="retrato">
      <Image src={foto} width={720} height={900} sizes="(max-width: 900px) 95vw, 405px" alt={`Retrato de ${nombre}`} />
      <figcaption>
        <h3>{nombre}</h3>
        <p><b>{papel}</b> {children}</p>
        <details className="trayectoria">
          <summary>Conoce su trayectoria</summary>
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
