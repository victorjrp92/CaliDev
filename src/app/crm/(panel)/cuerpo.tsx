/** El contenido de una sección, debajo de su barra. `ancho` quita el tope de 1240 px (tableros de columnas). */
export function Cuerpo({ children, ancho = false }: { children: React.ReactNode; ancho?: boolean }) {
  return <div className={ancho ? "cuerpo cuerpo-ancho" : "cuerpo"}>{children}</div>;
}
