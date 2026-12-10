import express from 'express';
import fs from 'fs';
import path from 'path';
import { getServerConfig } from '../server/config';
import { createApiRouter } from '../server/routes/apiRouter';
import { listCategories } from '../server/services/categoryService';
import { listProducts } from '../server/services/productService';

const app = express();
app.set('trust proxy', 1);
app.disable('x-powered-by');

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://fonts.googleapis.com https://*.nomba.com https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https://kirasecretskincare1.com https://*.wp.com https://*.googleusercontent.com https://images.unsplash.com https://*",
      "connect-src 'self' https://kirasecretskincare1.com https://open.er-api.com https://*.nomba.com https://api.nomba.com",
      "frame-src 'self' https://*.nomba.com",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; ')
  );
  next();
});

app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use('/api', createApiRouter());

app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (!err) return next();
  const status =
    (err as { status?: number; statusCode?: number })?.status ||
    (err as { statusCode?: number })?.statusCode ||
    500;
  if (req.path.startsWith('/api')) {
    if (status === 400 || err instanceof SyntaxError) {
      res.status(400).json({ error: 'Invalid JSON request payload.', code: 'BAD_REQUEST' });
      return;
    }
    res.status(status).json({ error: 'An unexpected storefront error occurred.', code: 'SERVER_ERROR' });
    return;
  }
  res.status(status).send('An unexpected error occurred.');
});

app.get('/robots.txt', (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=3600');
  const cfg = getServerConfig();
  const baseUrl = cfg.siteUrl || 'https://kirasecretskincare1.com';
  res.type('text/plain').send(
    [
      'User-agent: *',
      'Allow: /',
      'Disallow: /api/',
      'Disallow: /cart',
      'Disallow: /checkout',
      'Disallow: /my-account',
      'Disallow: /wishlist',
      'Disallow: /login',
      'Disallow: /register',
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n')
  );
});

app.get('/sitemap.xml', async (_req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  const cfg = getServerConfig();
  const baseUrl = cfg.siteUrl || 'https://kirasecretskincare1.com';
  const staticRoutes = [
    '/',
    '/shop',
    '/about',
    '/contact',
    '/faq',
    '/track-order',
    '/shipping-delivery',
    '/returns-refunds',
    '/privacy-policy',
    '/terms-and-conditions',
  ];
  let dynamicRoutes: string[] = [];
  try {
    const [cats, prods] = await Promise.all([
      listCategories(),
      listProducts({ perPage: 48 }),
    ]);
    dynamicRoutes = [
      ...cats.map((c) => `/product-category/${c.slug}`),
      ...prods.products.map((p) => `/product/${p.slug}`),
    ];
  } catch {
    // fallback to static routes
  }
  const urls = [...staticRoutes, ...dynamicRoutes]
    .map(
      (route) =>
        `<url><loc>${baseUrl}${route}</loc><changefreq>${route.startsWith('/product/') ? 'daily' : 'weekly'}</changefreq></url>`
    )
    .join('');
  res.type('application/xml').send(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
  );
});

// PWA: Manifest & Service Worker & Brand Icons
app.get(['/manifest.webmanifest', '/manifest.json'], (_req, res) => {
  res.setHeader('Content-Type', 'application/manifest+json');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  const p = path.resolve(process.cwd(), 'public/manifest.webmanifest');
  if (fs.existsSync(p)) {
    res.sendFile(p);
  } else {
    res.status(404).json({ error: 'Manifest not found' });
  }
});

app.get('/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
  const p = path.resolve(process.cwd(), 'public/sw.js');
  if (fs.existsSync(p)) {
    res.sendFile(p);
  } else {
    res.status(404).send('// Service worker not found');
  }
});

app.get(
  ['/icon.svg', '/icon-192.png', '/icon-512.png', '/icon-maskable-512.png', '/apple-touch-icon.png'],
  (_req, res) => {
    res.setHeader('Content-Type', 'image/svg+xml');
    res.setHeader('Cache-Control', 'public, max-age=86400, stale-while-revalidate=604800');
    const p = path.resolve(process.cwd(), 'public/icon.svg');
    if (fs.existsSync(p)) {
      res.sendFile(p);
    } else {
      res.status(404).send('Icon not found');
    }
  }
);

export default app;
