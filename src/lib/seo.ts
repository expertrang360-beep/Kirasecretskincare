import type { Product } from '../types/commerce';

export interface SeoConfig {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: 'website' | 'product';
  image?: string;
  noIndex?: boolean;
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

function setMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function removeMetaTag(attr: 'name' | 'property', key: string): void {
  const el = document.querySelector(`meta[${attr}="${key}"]`);
  if (el) el.remove();
}

export function applyPageSeo(config: SeoConfig): void {
  const siteBase = (import.meta.env.VITE_SITE_URL as string | undefined) || window.location.origin;
  const cleanPath = config.canonicalPath || window.location.pathname;
  const canonicalUrl = `${siteBase.replace(/\/+$/, '')}${cleanPath}`;

  document.title = config.title;
  setMetaTag('name', 'description', config.description);
  setMetaTag('name', 'robots', config.noIndex ? 'noindex, nofollow' : 'index, follow');
  setMetaTag('property', 'og:title', config.title);
  setMetaTag('property', 'og:description', config.description);
  setMetaTag('property', 'og:type', config.ogType || 'website');
  setMetaTag('property', 'og:url', canonicalUrl);
  setMetaTag('name', 'twitter:title', config.title);
  setMetaTag('name', 'twitter:description', config.description);

  if (config.image) {
    const absImg = config.image.startsWith('http') ? config.image : `${window.location.origin}${config.image}`;
    setMetaTag('property', 'og:image', absImg);
    setMetaTag('name', 'twitter:image', absImg);
  } else {
    removeMetaTag('property', 'og:image');
    removeMetaTag('name', 'twitter:image');
  }

  let linkEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!linkEl) {
    linkEl = document.createElement('link');
    linkEl.setAttribute('rel', 'canonical');
    document.head.appendChild(linkEl);
  }
  linkEl.setAttribute('href', canonicalUrl);

  const existingScript = document.getElementById('kira-structured-data');
  if (existingScript) existingScript.remove();

  if (config.jsonLd) {
    const script = document.createElement('script');
    script.id = 'kira-structured-data';
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(config.jsonLd);
    document.head.appendChild(script);
  }
}

export function buildOrganizationJsonLd(siteUrl: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Kira Secret Skincare',
    url: siteUrl,
    sameAs: [],
  };
}

export function buildProductJsonLd(product: Product, siteUrl: string): Array<Record<string, unknown>> {
  const url = `${siteUrl.replace(/\/+$/, '')}/product/${product.slug}`;
  return [
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.name,
      sku: product.sku,
      image: product.images.map((i) => i.src),
      description: product.short_description,
      brand: {
        '@type': 'Brand',
        name: 'Kira Secret Skincare',
      },
      offers: {
        '@type': 'Offer',
        url,
        priceCurrency: 'NGN',
        price: product.price,
        availability:
          product.stock_status === 'instock'
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
      },
      ...(product.rating_count > 0
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: product.average_rating,
              reviewCount: product.rating_count,
            },
          }
        : {}),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: siteUrl },
        { '@type': 'ListItem', position: 2, name: 'Shop', item: `${siteUrl}/shop` },
        { '@type': 'ListItem', position: 3, name: product.name, item: url },
      ],
    },
  ];
}
