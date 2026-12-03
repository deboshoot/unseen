import type { Plugin } from 'vite';
import { getPageMetadata, publicPagePaths, siteOrigin } from '../src/lib/page-metadata';

const marker = '<!-- page-metadata -->';
const fallbackHtml = '__pages/fallback.html';
const htmlFile = (path: string) => path === '/' ? 'index.html' : `__pages${path}.html`;
const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const sitemap = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...publicPagePaths.map(path => `  <url><loc>${escape(`${siteOrigin}${path}`)}</loc></url>`),
  '</urlset>',
  '',
].join('\n');

function renderMetadata(html: string, pathname?: string) {
  const metadata = pathname === undefined ? null : getPageMetadata(pathname);
  if (!metadata) return html.replace(marker, '<title>UNSEEN</title>\n    <meta name="robots" content="noindex" />');

  const title = escape(metadata.title);
  const description = escape(metadata.description);
  const canonical = escape(metadata.canonical);
  const tags = [
    `<title>${title}</title>`,
    `<meta name="description" content="${description}" />`,
    `<link rel="canonical" href="${canonical}" />`,
    `<meta property="og:title" content="${title}" />`,
    `<meta property="og:description" content="${description}" />`,
    `<meta property="og:url" content="${canonical}" />`,
    `<meta name="twitter:title" content="${title}" />`,
    `<meta name="twitter:description" content="${description}" />`,
  ];
  if (pathname === '/') {
    tags.push(`<script type="application/ld+json">${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'UNSEEN',
      alternateName: 'Unseen Arena',
      url: `${siteOrigin}/`,
      description: metadata.description,
      inLanguage: 'it',
    }).replace(/</g, '\\u003c')}</script>`);
  }
  return html.replace(marker, tags.join('\n    '));
}

export default function pageMetadataPlugin(): Plugin {
  return {
    name: 'unseen-page-metadata',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        if (req.url?.split('?')[0] !== '/sitemap.xml') return next();
        res.setHeader('Content-Type', 'application/xml; charset=utf-8');
        res.end(sitemap);
      });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = (req.url ?? '/').split('?')[0].replace(/\/+$/, '').toLowerCase() || '/';
        if (path === '/how-it-works') {
          res.writeHead(308, { Location: '/regolamento' }).end();
          return;
        }
        if (publicPagePaths.includes(path) && path !== '/') req.url = `/${htmlFile(path)}`;
        else if (path !== '/' && !path.includes('.')) req.url = `/${fallbackHtml}`;
        next();
      });
    },
    transformIndexHtml(html, context) {
      if (!context.server || !html.includes(marker)) return html;
      const path = (context.originalUrl ?? context.path).split('?')[0];
      return renderMetadata(html, path === '/index.html' ? '/' : path);
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html'];
        if (index?.type !== 'asset' || typeof index.source !== 'string' || !index.source.includes(marker)) {
          this.error('Missing page metadata marker in the built index.html');
        }
        const template = index.source;
        index.source = renderMetadata(template, '/');
        for (const path of publicPagePaths.filter(path => path !== '/')) {
          this.emitFile({ type: 'asset', fileName: htmlFile(path), source: renderMetadata(template, path) });
        }
        this.emitFile({ type: 'asset', fileName: fallbackHtml, source: renderMetadata(template) });
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap });
      },
    },
  };
}
