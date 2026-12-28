import type { ReactNode } from "react";
import { Cascara } from "@/components/rutas/cascara";

/** Gana a `[locale]` solo en `/en`; las páginas interiores siguen saliendo de allí. */
export default function InicioLayout({ children }: { children: ReactNode }) {
  return <Cascara idioma="en">{children}</Cascara>;
}
