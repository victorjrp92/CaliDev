/** El contenido de una sección, debajo de su barra. `ancho` quita el tope de 1240 px (tableros de columnas); `amplio` además usa todo el alto. */
export function Cuerpo({ children, ancho = false, amplio = false }: { children: React.ReactNode; ancho?: boolean; amplio?: boolean }) {
  return <div className={amplio ? "cuerpo cuerpo-amplio" : ancho ? "cuerpo cuerpo-ancho" : "cuerpo"}>{children}</div>;
}
