/** Sesiones de los últimos 7 días como barritas, y el total en palabras. */
export function BarraUso({ uso7 }: { uso7: number[] }) {
  const max = Math.max(...uso7, 1);
  const total = uso7.reduce((s, n) => s + n, 0);
  return (
    <div className="uso7">
      <span aria-hidden="true">
        {uso7.map((n, i) => <i key={i} data-cero={n === 0 ? "" : undefined} style={{ height: `${Math.max(2, Math.round((n / max) * 18))}px` }} />)}
      </span>
      <span>{total} {total === 1 ? "sesión" : "sesiones"} en 7 días</span>
    </div>
  );
}
