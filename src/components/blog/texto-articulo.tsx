import { MDXRemote } from 'next-mdx-remote/rsc';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';
import rehypeSlug from 'rehype-slug';
import remarkGfm from 'remark-gfm';
import { BloqueCodigo } from './bloque-codigo';

/**
 * El texto de un artículo. Lo usan la página pública y la vista previa del CRM,
 * para que lo que se aprueba sea lo que sale. `md` es para lo que viene de la
 * base: como MDX, unas llaves en el texto se ejecutarían en el servidor.
 */
export function TextoArticulo({ texto, formato = 'mdx', copiar, copiado }: { texto: string; formato?: 'md' | 'mdx'; copiar: string; copiado: string }) {
  return (
    <MDXRemote
      source={texto}
      components={{ pre: (p) => <BloqueCodigo {...p} copiar={copiar} copiado={copiado} /> }}
      options={{
        mdxOptions: {
          format: formato,
          remarkPlugins: [remarkGfm],
          rehypePlugins: [rehypeSlug, [rehypeAutolinkHeadings, { behavior: 'wrap' }]],
        },
      }}
    />
  );
}
