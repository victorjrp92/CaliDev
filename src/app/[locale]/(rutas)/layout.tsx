import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getMessages, getTranslations } from 'next-intl/server';
import { notFound } from 'next/navigation';
import { routing } from '@/i18n/routing';
import { JsonLd } from '@/components/json-ld';
import { Barra } from '@/components/rutas/barra';
import { Cascara } from '@/components/rutas/cascara';
import { Pie } from '@/components/rutas/pie';
import { FICHA_EMPRESA } from '@/lib/rutas/datos-google';
import '@/styles/rutas/blog.css';

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

/**
 * El blog, con el mismo diseño que la portada nueva.
 *
 * Va en su propio grupo porque el resto de `[locale]` sigue en SEÑAL y cada
 * diseño pone su `<html>`. El grupo no aparece en la URL.
 */
export default async function BlogLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: 'blog' });

  return (
    <Cascara idioma={locale}>
      <NextIntlClientProvider messages={await getMessages()}>
        <JsonLd data={FICHA_EMPRESA} />
        <a className="salto" href="#contenido">{t('salto')}</a>
        <Barra idioma={locale} seccion="/blog" />
        <main id="contenido">{children}</main>
        <Pie idioma={locale} seccion="/blog" />
      </NextIntlClientProvider>
    </Cascara>
  );
}
