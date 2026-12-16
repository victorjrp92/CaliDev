"use client";

import Link from "next/link";
import { type ComponentProps, useState } from "react";

/**
 * El `<Link>` del CRM. Precarga solo cuando el puntero pasa por encima, al
 * enfocarlo o al tocarlo, no por estar a la vista: con la precarga normal cada
 * página del CRM disparaba 50 peticiones al servidor en 3 s (una por fila,
 * pestaña y opción del menú) y el 16-dic-2026 esas ráfagas dejaron la base
 * colgada. Así se precarga lo que la persona está a punto de abrir.
 */
export default function Enlace({ onMouseEnter, onFocus, onTouchStart, ...props }: ComponentProps<typeof Link>) {
  const [activo, setActivo] = useState(false);
  return (
    <Link
      {...props}
      prefetch={activo ? null : false}
      onMouseEnter={(e) => {
        setActivo(true);
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        setActivo(true);
        onFocus?.(e);
      }}
      onTouchStart={(e) => {
        setActivo(true);
        onTouchStart?.(e);
      }}
    />
  );
}
