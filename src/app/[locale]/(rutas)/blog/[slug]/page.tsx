import { getPostBySlug, getAllPosts, getRelatedPosts } from '@/lib/blog';
import { MDXRemote } from 'next-mdx-remote/rsc';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { ShareButtons } from '@/components/share-buttons';
import { BloqueCodigo } from '@/components/blog/bloque-codigo';
import { FichaArticulo } from '@/components/blog/ficha-articulo';
import { alternatesDe, urlCanonica } from '@/lib/canonica';
import remarkGfm from 'remark-gfm';
import rehypeSlug from 'rehype-slug';
import rehypeAutolinkHeadings from 'rehype-autolink-headings';

export async function generateStaticParams() {
  const posts = getAllPosts();
  return posts.map(post => ({ slug: post.slug }));
}

/**
 * El canonical apunta al idioma del ARTÍCULO, no al de la URL, y aquí NO se
 * emite grupo hreflang.
 *
 * Es el único sitio del sitio donde no vale el canonical autorreferente: hay un
 * solo archivo MDX por slug y `getPostBySlug` lo sirve bajo los tres idiomas a
 * propósito, para que quien llegue de un enlace pueda leerlo. Eso significa que
 * `/en/blog/x`, `/es/blog/x` y `/de/blog/x` devuelven exactamente el mismo
 * texto: tres canonical autorreferentes le dirían a un buscador que indexe tres
 * copias del mismo artículo. Apuntando los tres al idioma real del post, las
 * tres URLs siguen abriéndose para quien las visita y solo se indexa una.
 *
 * Y por eso mismo `idiomas: false`. Un grupo hreflang dice «esto es el mismo
 * contenido traducido, sirve a cada quien el suyo», y aquí no hay traducción
 * ninguna: hay un texto servido tres veces. Declararlo sería falso, y además se
 * daría de bruces con el canonical de arriba —Google exige que cada miembro de
 * un grupo hreflang sea autocanónico, y dos de los tres no lo son—, lo que tira
 * el grupo entero. Las otras cuatro familias de rutas (home, about, blog,
 * contact) sí están traducidas de verdad y sí lo declaran.
 */
export async function generateMetadata({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const post = getPostBySlug(slug, locale);
  if (!post) return { title: 'Post Not Found' };
  const ruta = `/blog/${slug}`;
  return {
    title: post.title,
    description: post.description,
    authors: [{ name: post.author }],
    alternates: alternatesDe(post.locale, ruta, { idiomas: false }),
    openGraph: {
      title: post.title,
      description: post.description,
      type: 'article',
      url: urlCanonica(post.locale, ruta),
      publishedTime: post.date,
      authors: [post.author],
      tags: post.tags,
    },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ locale: string; slug: string }> }) {
  const { locale, slug } = await params;
  const post = getPostBySlug(slug, locale);
  const t = await getTranslations({ locale, namespace: 'blog' });

  if (!post) notFound();

  const relacionados = getRelatedPosts(post);

  const fecha = new Date(post.date).toLocaleDateString(locale, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <>
      <header className="blog-cabeza articulo-cabeza">
        <div className="ancho">
          <p className="dato">
            {post.category} · {fecha} · {parseInt(post.readingTime)} {t('min_read')}
          </p>
          <h1>{post.title}</h1>
          <p>{post.description}</p>
          <p className="dato">
            {t('author')}: {post.author}
          </p>
        </div>
      </header>

      <div className="ancho articulo-caja">
        {/* Los estilos de `.articulo` viven en rutas/blog.css porque MDX genera
            las etiquetas y aquí no hay dónde ponerles clase. */}
        <article className="articulo">
          <MDXRemote
            source={post.content}
            components={{ pre: (p) => <BloqueCodigo {...p} copiar={t('copiar')} copiado={t('copiado')} /> }}
            options={{
              mdxOptions: {
                remarkPlugins: [remarkGfm],
                rehypePlugins: [rehypeSlug, [rehypeAutolinkHeadings, { behavior: 'wrap' }]],
              },
            }}
          />
        </article>
        <ShareButtons title={post.title} />
      </div>

      {relacionados.length > 0 && (
        <section className="blog-mas">
          <div className="ancho">
            <h2>{t('related')}</h2>
            <ul className="fichas">
              {relacionados.map((r) => (
                <FichaArticulo key={r.slug} post={r} />
              ))}
            </ul>
          </div>
        </section>
      )}
    </>
  );
}
