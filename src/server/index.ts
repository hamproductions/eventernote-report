import { join } from 'path';
import { Elysia } from 'elysia';
import { cors } from '@elysiajs/cors';
import { staticPlugin } from '@elysiajs/static';
import { logger } from '@bogeychan/elysia-logger';
import { connect } from 'elysia-connect-middleware';
import { renderPage } from 'vike/server';
import { eventRoutes, statsRoutes, healthRoute, favoriteArtistsRoutes, userProfileRoutes, artistRoutes, placeRoutes } from './routes';
import { rateLimit } from './services/rateLimit';
import { isCatalogStored } from './crawlers/artistCatalog';
import { reportServerError } from './services/errorReporting';

const PORT = process.env.PORT || 3002;
const isProduction = process.env.NODE_ENV === 'production';
const root = process.cwd();

const isStoredCatalog = ({ pathname, searchParams }: URL) => pathname === '/api/artists/catalog' && isCatalogStored(
  searchParams.get('href') ?? '',
  searchParams.get('startDate') ?? undefined,
  searchParams.get('endDate') ?? undefined
);

const app = new Elysia();
const redirectMatome = ({ request }: { request: Request }) => {
  const url = new URL(request.url);
  url.pathname = '/eventernote-matome';
  return new Response(null, { status: 308, headers: { Location: `${url.pathname}${url.search}` } });
};

// Elysia fails on HEAD for handlers that return a Response, and its CORS plugin marks every answer
// as `Vary: *`, which stops browsers and Cloudflare from keeping any file.
app
  .onRequest(async ({ request }) => {
    if (request.method !== 'HEAD') return;
    const { status, headers } = await app.handle(new Request(request.url, { headers: request.headers }));
    return new Response(null, { status, headers });
  })
  .use(cors({ credentials: true }))
  .onRequest(({ request, set }) => {
    if (!new URL(request.url).pathname.startsWith('/api/')) delete set.headers.vary;
  });

// Setup Vike dev middleware in development
if (!isProduction) {
  const { createDevMiddleware } = await import('vike/server');
  const { devMiddleware } = await createDevMiddleware({ root });
  app.use(connect(devMiddleware));
} else {
  // In production, serve static assets
  app
    .use(staticPlugin({
      assets: join(root, 'dist', 'client', 'assets'),
      prefix: '/assets',
      maxAge: 31536000,
      directive: 'immutable'
    }))
    .use(staticPlugin({
      assets: join(root, 'dist', 'client'),
      ignorePatterns: [/\/client\/assets\//],
      prefix: '/'
    }));
}

app
  .onError({ as: 'global' }, ({ code, error }) => {
    if (code !== 'NOT_FOUND' && code !== 'VALIDATION' && code !== 'PARSE') reportServerError(error, 'request');
  })
  // Middleware
  .use(logger())

  // Health check
  .use(healthRoute)

  // API routes
  .group('/api', (api) =>
    api
      .use(rateLimit({ isFree: isStoredCatalog }))
      .use(eventRoutes)
      .use(statsRoutes)
      .use(favoriteArtistsRoutes)
      .use(userProfileRoutes)
      .use(artistRoutes)
      .use(placeRoutes)
  )

  .get('/recap', redirectMatome)
  .head('/recap', redirectMatome)

  // Vike SSR handler - must be last
  .get('/*', async ({ request }) => {
    if (/^\/(@|__vite)|\.\w+$/.test(new URL(request.url).pathname)) return new Response('Not found', { status: 404 });
    const pageContextInit = { urlOriginal: request.url };
    const pageContext = await renderPage(pageContextInit);
    const { httpResponse } = pageContext;

    if (!httpResponse) {
      return new Response('Not found', { status: 404 });
    }

    const { body, statusCode, headers } = httpResponse;
    return new Response(body, {
      status: statusCode,
      headers: headers as HeadersInit
    });
  })

  .listen({ port: PORT, idleTimeout: 120 });

console.log(`🦊 Elysia server running at http://localhost:${PORT}`);

export type App = typeof app;
