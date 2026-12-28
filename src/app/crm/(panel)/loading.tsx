/**
 * Lo que se ve mientras llega la sección: el menú se queda y el contenido
 * cambia al instante a este esqueleto, en vez de no pasar nada hasta que el
 * servidor termina.
 */
export default function Cargando() {
  return (
    <div role="status" aria-label="Cargando" className="motion-safe:animate-pulse">
      <header className="barra">
        <div className="barra-titulos">
          <div className="h-7 w-48 rounded-md bg-[var(--hover)]" />
        </div>
      </header>
      <div className="cuerpo">
        <div className="flex flex-col gap-3">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-14 rounded-lg bg-[var(--hover)]" />
          ))}
        </div>
      </div>
    </div>
  );
}
