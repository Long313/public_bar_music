import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';

/**
 * SEO bits that need the public URL: canonical + absolute og:image, robots.txt and sitemap.xml.
 * The URL comes from SITE_URL, or on Vercel from VERCEL_PROJECT_PRODUCTION_URL (set automatically at build time).
 */
function seo(): Plugin {
  const raw = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '');
  const origin = raw.replace(/\/+$/, '');
  return {
    name: 'pbm-seo',
    transformIndexHtml: {
      order: 'post',
      handler: (html) => html
        // the app stylesheet isn't needed for the first paint (the boot screen is styled inline and covers the UI)
        .replace(/<link rel="stylesheet" crossorigin href="([^"]+)">/g, '<link rel="stylesheet" crossorigin href="$1" media="print" onload="this.media=\'all\'">\n    <noscript><link rel="stylesheet" href="$1"></noscript>')
        .replaceAll('%SEO_ORIGIN%', origin)
        .replace('<!--seo:canonical-->', origin ? `<link rel="canonical" href="${origin}/" />\n    <meta property="og:url" content="${origin}/" />` : ''),
    },
    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /', ...(origin ? [`Sitemap: ${origin}/sitemap.xml`] : []), ''].join('\n');
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots });
      if (origin) {
        const today = new Date().toISOString().slice(0, 10);
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${origin}/</loc><lastmod>${today}</lastmod></url>\n</urlset>\n`,
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), seo()],
  // dev: the Online Lounge server (npm run server) runs on :8787
  server: { proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
  preview: { proxy: { '/ws': { target: 'ws://localhost:8787', ws: true } } },
  build: {
    target: 'es2020',
    chunkSizeWarningLimit: 1600,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei', '@react-three/postprocessing', 'postprocessing'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    exclude: ['tests/e2e/**', 'node_modules/**'],
  },
} as never);
