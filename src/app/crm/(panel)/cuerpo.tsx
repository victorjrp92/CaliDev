/** El contenido de una sección, debajo de su barra. `amplio`: usa todo el ancho y el alto de la pantalla. */
export function Cuerpo({ children, amplio = false }: { children: React.ReactNode; amplio?: boolean }) {
  return <div className={amplio ? "cuerpo cuerpo-amplio" : "cuerpo"}>{children}</div>;
}
