import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import readingTime from 'reading-time';
import { unstable_cache } from 'next/cache';
import { productoBlog } from '@/lib/crm/blog/productos';
import { sql } from '@/lib/db';

const contentDir = path.join(process.cwd(), 'content/blog');

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  date: string;
  image?: string;
  tags: string[];
  category: string;
  locale: string;
  author: string;
  content: string;
  readingTime: string;
  /** Los que vienen del CRM son markdown; MDX ejecutaría como código lo que traiga el texto. */
  format?: 'md';
}

/** Con esta etiqueta el CRM avisa que publicó o retiró un artículo. */
export const ETIQUETA_ARTICULOS = 'articulos';

/**
 * Los artículos publicados desde el CRM (`crm_articulos`), siempre en español.
 * shortcut: se guardan todos juntos y Next no guarda más de 2 MB por entrada;
 * hacia los 200 artículos, separar la lista del texto.
 */
const delCrm = unstable_cache(
  async (): Promise<BlogPost[]> => {
    try {
      const { rows } = await sql<{ slug: string; titulo: string; descripcion: string; cuerpo: string; etiquetas: string[]; categoria: string; dia: string }>`
        SELECT slug, titulo, descripcion, cuerpo, etiquetas, producto AS categoria, to_char(publicado_at AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS dia
        FROM crm_articulos WHERE estado = 'publicado'`;
      return rows.map(a => ({
        slug: a.slug,
        title: a.titulo,
        description: a.descripcion,
        date: a.dia,
        tags: a.etiquetas,
        category: productoBlog(a.categoria)?.categoria ?? 'general',
        locale: 'es',
        author: 'Equipo Cali Dev',
        content: a.cuerpo,
        readingTime: readingTime(a.cuerpo).text,
        format: 'md' as const,
      }));
    } catch (e) {
      // La tabla nace la primera vez que alguien entra al CRM; hasta entonces no hay artículos, no hay error.
      if ((e as { code?: string }).code === '42P01') return [];
      throw e;
    }
  },
  [ETIQUETA_ARTICULOS],
  { tags: [ETIQUETA_ARTICULOS], revalidate: 3600 },
);

/** Los del repositorio y los del CRM, del más nuevo al más viejo. Si la base falla, el blog sigue con los del repositorio. */
async function todos(locale: string): Promise<BlogPost[]> {
  const archivos = fs.existsSync(contentDir)
    ? fs.readdirSync(contentDir).filter(f => f.endsWith('.mdx')).map(f => deArchivo(f.replace('.mdx', ''), locale)).filter((p): p is BlogPost => p !== null)
    : [];
  const publicados = await delCrm().catch(e => {
    console.error('blog: no se pudieron leer los artículos del CRM:', e instanceof Error ? e.message : e);
    return [];
  });
  return [...archivos, ...publicados.filter(p => !archivos.some(a => a.slug === p.slug))].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
}

/**
 * Artículos de un idioma, y solo de ese idioma.
 *
 * El filtro faltaba: `getPostBySlug` recibía el idioma y lo usaba únicamente
 * como valor por defecto, sin descartar nada, así que las tres listas devolvían
 * los cinco artículos. Un lector alemán veía cuatro textos en inglés y uno en
 * español presentados como si fueran suyos, que es peor que no tener ninguno:
 * lo segundo se entiende, lo primero parece un descuido.
 */
export async function getAllPosts(locale: string = 'en'): Promise<BlogPost[]> {
  return (await todos(locale)).filter(post => post.locale === locale);
}

/**
 * Un artículo por su slug.
 *
 * A propósito NO filtra por idioma: quien llega a la URL de un artículo por un
 * enlace o por un buscador debe poder leerlo aunque su interfaz esté en otro
 * idioma. Filtrar aquí devolvería un 404 a alguien que tiene el texto delante.
 * Quien filtra es `getAllPosts`, que es donde se decide qué se ofrece.
 *
 * Aquí un fallo de la base SÍ sube: responder 404 a un artículo que existe hace
 * que Google lo saque del índice; un 500 hace que vuelva después.
 */
export async function getPostBySlug(slug: string, locale: string = 'en'): Promise<BlogPost | null> {
  return deArchivo(slug, locale) ?? (await delCrm()).find(p => p.slug === slug) ?? null;
}

function deArchivo(slug: string, locale: string): BlogPost | null {
  const filePath = path.join(contentDir, `${slug}.mdx`);
  if (!fs.existsSync(filePath)) return null;

  const fileContents = fs.readFileSync(filePath, 'utf8');
  const { data, content } = matter(fileContents);
  const stats = readingTime(content);

  return {
    slug,
    title: data.title || slug,
    description: data.description || '',
    date: data.date ? new Date(data.date).toISOString().split('T')[0] : '',
    image: data.image || null,
    tags: data.tags || [],
    category: data.category || 'general',
    locale: data.locale || locale,
    author: data.author || 'Victor Ramos',
    content,
    readingTime: stats.text,
  };
}

export async function getAllTags(locale: string = 'en'): Promise<string[]> {
  const posts = await getAllPosts(locale);
  const tags = new Set<string>();
  posts.forEach(p => p.tags.forEach(t => tags.add(t)));
  return Array.from(tags);
}

export async function getAllCategories(locale: string = 'en'): Promise<string[]> {
  const posts = await getAllPosts(locale);
  const cats = new Set<string>();
  posts.forEach(p => cats.add(p.category));
  return Array.from(cats);
}

/**
 * Artículos relacionados: primero los de la misma categoría, después los más
 * recientes del mismo idioma.
 *
 * Van al final de cada artículo en vez de una llamada a agendar. El blog está
 * para dar algo gratis y para que los buscadores encuentren el sitio; enlazar
 * el propio contenido sirve a las dos cosas, y una llamada a vender no sirve a
 * ninguna.
 */
export async function getRelatedPosts(post: BlogPost, limite = 3): Promise<BlogPost[]> {
  const resto = (await getAllPosts(post.locale)).filter(p => p.slug !== post.slug);
  const mismaCategoria = resto.filter(p => p.category === post.category);
  const demas = resto.filter(p => p.category !== post.category);
  return [...mismaCategoria, ...demas].slice(0, limite);
}

/**
 * Artículos escritos en OTRO idioma que el pedido.
 *
 * Existen porque esconderlos sería peor que mostrarlos: hoy hay cuatro textos
 * en inglés y uno en español, y un lector en español que solo viera uno pensaría
 * que el blog está vacío. Van en su propia sección y marcados con su idioma, no
 * mezclados: enseñar contenido en inglés bajo una URL `/es/` sin avisar es lo
 * que hacía el sitio antes y lo que confunde tanto al lector como a Google.
 */
export async function getPostsInOtherLanguages(locale: string): Promise<BlogPost[]> {
  return (await todos(locale)).filter(p => p.locale !== locale);
}
