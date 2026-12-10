import express from 'express';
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

app.get('/robots.txt', (_req, res) => {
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
      `Sitemap: ${baseUrl}/sitemap.xml`,
    ].join('\n')
  );
});

app.get('/sitemap.xml', async (_req, res) => {
  const cfg = getServerConfig();
  const baseUrl = cfg.siteUrl || 'https://kirasecretskincare1.com';
  const staticRoutes = [
    '/',
    '/shop',
    '/about',
    '/contact',
    '/faq',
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

export default app;
