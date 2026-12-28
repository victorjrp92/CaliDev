import type { NextConfig } from "next";
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  // El agente del blog (cron /api/crm/agentes) lee content/blog/*.mdx con fs: el
  // rastreo no lo ve solo, hay que meter la carpeta en la función.
  outputFileTracingIncludes: {
    '/api/crm/agentes': ['./content/blog/**/*'],
  },
  // El panel viejo de leads vive ahora en el CRM. Solo la página: las rutas
  // hijas (/servinomic/leads/agendar, /contratos…) siguen sirviendo al CRM.
  async redirects() {
    return [
      { source: "/servinomic/leads", destination: "/crm/ventas", permanent: true },
      { source: "/servinomic/contratos", destination: "/crm/contratos", permanent: true },
      { source: "/admin/payments", destination: "/crm/finanzas/cobros", permanent: true },
      // Los arranques cuelgan ahora de cada cliente; su API (/servinomic/arranques/api) sigue igual.
      { source: "/servinomic/arranques", destination: "/crm/clientes", permanent: true },
      { source: "/servinomic/arranques/:id(\\d+)", destination: "/crm/clientes/arranques/:id", permanent: true },
    ];
  },
};

export default withNextIntl(nextConfig);
