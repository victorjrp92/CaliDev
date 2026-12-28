import type { CSSProperties } from "react";

/** Pasa variables de CSS por `style`: React las acepta, pero su tipo no las declara. */
export function variables(valores: Record<`--${string}`, string | number>): CSSProperties {
  return valores as CSSProperties;
}
