import { getAllPosts, getAllCategories, getPostsInOtherLanguages } from '@/lib/blog';
import { getTranslations } from 'next-intl/server';
import { BlogList } from '@/components/blog-list';
import { OtrosIdiomas } from '@/components/otros-idiomas';
import { alternatesDe } from '@/lib/canonica';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'blog' });
  return {
    title: t('title'),
    description: t('subtitle'),
    alternates: alternatesDe(locale, '/blog'),
  };
}

/**
 * Blog.
 *
 * NO lleva el panel de cierre. Esta sección existe para dar algo gratis y para
 * que los buscadores encuentren el sitio; meterle una llamada a agendar la
 * convierte en un embudo y traiciona el trato: quien viene a leer, lee.
 *
 * Dos listas y no una: primero lo escrito en el idioma de quien mira, después
 * lo demás marcado con su idioma. Antes no había filtro y los cuatro textos en
 * inglés aparecían bajo `/es/` como si fueran españoles, que confunde al lector
 * y a Google por igual; pero filtrar y ya escondía cuatro artículos buenos y
 * dejaba el blog en español pareciendo vacío. Nada se oculta, nada se disfraza.
 */
export default async function BlogPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const posts = await getAllPosts(locale);
  const categories = await getAllCategories(locale);
  const t = await getTranslations({ locale, namespace: 'blog' });

  const otros = await getPostsInOtherLanguages(locale);

  return (
    <>
      <header className="blog-cabeza">
        <div className="ancho">
          <h1>{t('title')}</h1>
          <p>{t('subtitle')}</p>
        </div>
      </header>

      <div className="ancho blog-lista">
        {posts.length > 0 ? (
          <BlogList posts={posts} categories={categories} />
        ) : (
          <div className="blog-vacio">
            <h2>{t('vacio_titulo')}</h2>
            <p>{t('vacio_desc')}</p>
          </div>
        )}
      </div>

      {otros.length > 0 && <OtrosIdiomas posts={otros} />}
    </>
  );
}
