import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { Readable } from 'node:stream';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();
const backendUrl = (process.env['BACKEND_URL'] ?? 'http://backend:3000').replace(/\/$/, '');
const siteUrl = (process.env['PUBLIC_SITE_URL'] ?? '').replace(/\/$/, '');

app.get('/sitemap.xml', async (_req, res) => {
  try {
    const base = siteUrl || '';
    const urls = new Set<string>(['/','/quienes-somos.htm','/servicios.htm','/blog.htm','/contactenos']);
    const cats = await fetch(new URL('/api/v1/categories', backendUrl)).then(r=>r.json() as Promise<any>);
    for (const c of (cats.data ?? [])) {
      if (!c.slug || ['root','home'].includes(c.slug)) continue;
      urls.add('/' + c.slug + '/');
    }
    // Category paths with children are better handled later; keep unique slugs.
    const props = await fetch(new URL('/api/v1/properties?page=1&pageSize=100&sortBy=reference&direction=asc', backendUrl)).then(r=>r.json() as Promise<any>);
    const totalPages = props.pagination?.pageCount ?? 1;
    for (const item of (props.data ?? [])) if (item.slug) urls.add('/' + item.slug + '.html');
    for (let page=2; page<=totalPages; page++) {
      const p = await fetch(new URL(`/api/v1/properties?page=${page}&pageSize=100&sortBy=reference&direction=asc`, backendUrl)).then(r=>r.json() as Promise<any>);
      for (const item of (p.data ?? [])) if (item.slug) urls.add('/' + item.slug + '.html');
    }
    const body = ['<?xml version="1.0" encoding="UTF-8"?>','<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
      ...[...urls].map(u=>`<url><loc>${base}${u}</loc></url>`),
      '</urlset>'].join('');
    res.type('application/xml').send(body);
  } catch (error) {
    res.status(500).type('text/plain').send('sitemap error');
  }
});

app.get('/index.php', (req, res, next) => {
  if (String(req.query['controller'] ?? '') === 'contact') {
    res.redirect(301, '/contactenos');
    return;
  }
  next();
});

app.use(['/api', '/docs'], async (req, res): Promise<void> => {
  try {
    const target = new URL(req.originalUrl, backendUrl);
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      if (['host', 'connection', 'content-length'].includes(key.toLowerCase())) continue;
      headers.set(key, Array.isArray(value) ? value.join(',') : value);
    }
    const response = await fetch(target, {
      method: req.method,
      headers,
      body: ['GET', 'HEAD'].includes(req.method) ? undefined : (req as any),
      duplex: ['GET', 'HEAD'].includes(req.method) ? undefined : 'half',
      redirect: 'manual',
    } as any);
    res.status(response.status);
    response.headers.forEach((value, key) => {
      if (!['content-encoding', 'transfer-encoding', 'content-length'].includes(key.toLowerCase())) res.setHeader(key, value);
    });
    if (!response.body) {
      res.end();
      return;
    }
    Readable.fromWeb(response.body as any).pipe(res);
  } catch (error) {
    res.status(502).json({ message: 'Backend no disponible', detail: String(error) });
  }
});

/**
 * Example Express Rest API endpoints can be defined here.
 * Uncomment and define endpoints as necessary.
 *
 * Example:
 * ```ts
 * app.get('/api/{*splat}', (req, res) => {
 *   // Handle API request
 * });
 * ```
 */

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  }),
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use((req, res, next) => {
  angularApp
    .handle(req)
    .then(async (response) => {
      if (!response) return next();
      if (response.status === 200) {
        const url = new URL(req.originalUrl, 'http://localhost');
        const pathname = url.pathname;
        const isStaticKnown =
          pathname === '/' ||
          pathname === '/index.php' ||
          pathname === '/contactenos' ||
          pathname.endsWith('.html') ||
          pathname.endsWith('.htm');
        if (!isStaticKnown) {
          // Category-like legacy paths: return 404 when category does not exist.
          const looksLikeCategory = /^\/[a-z0-9\-\/]+\/$/.test(pathname) || /^\/[a-z0-9\-]+$/.test(pathname);
          if (looksLikeCategory) {
            try {
              const check = await fetch(new URL('/api/v1/categories/by-path?path=' + encodeURIComponent(pathname), backendUrl));
              if (check.status === 404) {
                const body = await response.text();
                res.status(404).type('text/html; charset=utf-8').send(body);
                return;
              }
            } catch {
              // Keep rendered response if check fails.
            }
          } else {
            const body = await response.text();
            res.status(404).type('text/html; charset=utf-8').send(body);
            return;
          }
        }
      }
      return writeResponseToNodeResponse(response, res);
    })
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, (error) => {
    if (error) {
      throw error;
    }

    console.log(`Node Express server listening on http://localhost:${port}`);
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
