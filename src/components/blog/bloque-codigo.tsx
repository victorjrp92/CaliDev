'use client';

import { useRef, useState, type ComponentProps } from 'react';

/**
 * Un bloque de código o de prompt con botón «Copiar». Quien llega del celular
 * no sabe seleccionar veinte líneas con el dedo: un toque y queda copiado.
 */
export function BloqueCodigo({ copiar, copiado, ...pre }: ComponentProps<'pre'> & { copiar: string; copiado: string }) {
  const ref = useRef<HTMLPreElement>(null);
  const [hecho, setHecho] = useState(false);

  async function alPortapapeles() {
    const texto = ref.current?.innerText ?? '';
    try {
      await navigator.clipboard.writeText(texto.trim());
      setHecho(true);
      setTimeout(() => setHecho(false), 2000);
    } catch {
      // Sin permiso de portapapeles el texto sigue ahí para copiarlo a mano.
    }
  }

  return (
    <div className="bloque-codigo">
      <pre ref={ref} {...pre} />
      <button type="button" onClick={alPortapapeles} className="bloque-codigo-boton" aria-live="polite">
        {hecho ? copiado : copiar}
      </button>
    </div>
  );
}
