import { catalogCache } from '../cache';
import { assertWooConfiguredInProd, isWooRestConfigured, isWooStoreConfigured } from '../config';
import { DEV_PRODUCTS } from '../devFixtures';
import { wooRestRequest, wooStoreApiRequest } from '../httpClient';
import { sanitizeHtmlContent, sanitizePlainText, stripHtmlToText } from '../security';
import type { Product, ProductAttribute, ProductVariation } from '../../src/types/commerce';
import { getCategoryBySlug } from './categoryService';
import { getProductVariations } from './variationService';

export interface ProductQueryParams {
  page?: number;
  perPage?: number;
  category?: string;
  search?: string;
  featured?: boolean;
  sort?: 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'rating' | 'bestselling';
  minPrice?: number;
  maxPrice?: number;
  inStockOnly?: boolean;
}

export interface ProductListResult {
  products: Product[];
  total: number;
  totalPages: number;
  page: number;
  perPage: number;
  isDevFixture: boolean;
}

interface WooRawMetaData {
  key: string;
  value: unknown;
}

interface WooRawProduct {
  id: number;
  name: string;
  slug: string;
  type: 'simple' | 'variable' | 'grouped' | 'external';
  sku: string;
  price: string;
  regular_price: string;
  sale_price: string;
  on_sale: boolean;
  stock_status: 'instock' | 'outofstock' | 'onbackorder';
  stock_quantity: number | null;
  manage_stock: boolean;
  featured: boolean;
  average_rating: string;
  rating_count: number;
  total_sales?: number;
  date_created?: string;
  short_description: string;
  description: string;
  categories: Array<{ id: number; name: string; slug: string }>;
  images: Array<{ id: number; src: string; alt: string; name?: string }>;
  attributes: Array<{
    id: number;
    name: string;
    slug?: string;
    variation: boolean;
    visible: boolean;
    options: string[];
  }>;
  related_ids: number[];
  meta_data?: WooRawMetaData[];
}

interface StoreApiRawProduct {
  id: number;
  name: string;
  slug: string;
  type: 'simple' | 'variable' | 'grouped' | 'external';
  sku: string;
  short_description: string;
  description: string;
  on_sale: boolean;
  prices: {
    price: string;
    regular_price: string;
    sale_price: string;
    currency_minor_unit: number;
  };
  average_rating: string;
  review_count: number;
  is_in_stock: boolean;
  is_on_backorder?: boolean;
  categories: Array<{ id: number; name: string; slug: string }>;
  images: Array<{ id: number; src: string; alt: string; name?: string }>;
  attributes: Array<{
    id: number;
    name: string;
    taxonomy?: string;
    has_variations: boolean;
    terms: Array<{ id: number; name: string; slug: string }>;
  }>;
  variations: Array<{
    id: number;
    attributes: Array<{ name: string; value: string }>;
  }>;
  add_to_cart?: { maximum?: number };
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&#038;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#8217;/g, '’')
    .replace(/&#8211;/g, '–')
    .replace(/&ndash;/g, '–');
}

function formatStoreMinor(raw: string | undefined, minorUnit: number): string {
  const num = Number(raw || 0);
  if (!Number.isFinite(num)) return '0';
  if (minorUnit <= 0) return String(Math.round(num));
  const scaled = num / Math.pow(10, minorUnit);
  return scaled % 1 === 0 ? String(scaled) : scaled.toFixed(minorUnit);
}

function extractMetaText(meta: WooRawMetaData[] | undefined, keys: string[]): string | undefined {
  if (!meta) return undefined;
  for (const key of keys) {
    const found = meta.find((m) => m.key.toLowerCase() === key.toLowerCase());
    if (found && typeof found.value === 'string' && found.value.trim()) {
      return stripHtmlToText(found.value);
    }
  }
  return undefined;
}

function mapWooProduct(raw: WooRawProduct): Product {
  return {
    id: raw.id,
    name: decodeHtmlEntities(sanitizePlainText(raw.name, 220)),
    slug: sanitizePlainText(raw.slug, 220),
    type: raw.type || 'simple',
    sku: sanitizePlainText(raw.sku, 80),
    price: String(raw.price || raw.regular_price || '0'),
    regular_price: String(raw.regular_price || raw.price || '0'),
    sale_price: String(raw.sale_price || ''),
    on_sale: Boolean(raw.on_sale),
    stock_status: raw.stock_status || 'instock',
    stock_quantity: raw.stock_quantity ?? null,
    manage_stock: Boolean(raw.manage_stock),
    featured: Boolean(raw.featured),
    average_rating: String(raw.average_rating || '0'),
    rating_count: Number(raw.rating_count || 0),
    total_sales: Number(raw.total_sales || 0),
    date_created: raw.date_created,
    short_description: decodeHtmlEntities(stripHtmlToText(raw.short_description)),
    description: sanitizeHtmlContent(raw.description),
    ingredients: extractMetaText(raw.meta_data, ['ingredients', '_ingredients', 'kira_ingredients']),
    usage_instructions: extractMetaText(raw.meta_data, [
      'usage_instructions',
      'how_to_use',
      '_usage_instructions',
      'kira_usage',
    ]),
    shipping_info: extractMetaText(raw.meta_data, ['shipping_info', '_shipping_info']),
    categories: (raw.categories || []).map((c) => ({
      id: c.id,
      name: decodeHtmlEntities(sanitizePlainText(c.name, 120)),
      slug: sanitizePlainText(c.slug, 120),
    })),
    images: (raw.images || []).map((img) => ({
      id: img.id,
      src: img.src,
      alt: decodeHtmlEntities(sanitizePlainText(img.alt || raw.name, 200)),
      name: img.name ? sanitizePlainText(img.name, 120) : undefined,
    })),
    attributes: (raw.attributes || []).map((attr) => ({
      id: attr.id,
      name: decodeHtmlEntities(sanitizePlainText(attr.name, 80)),
      slug: attr.slug,
      variation: Boolean(attr.variation),
      visible: Boolean(attr.visible),
      options: (attr.options || []).map((o) => decodeHtmlEntities(sanitizePlainText(o, 80))),
    })),
    variations: [],
    related_ids: raw.related_ids || [],
  };
}

function mapStoreApiProduct(raw: StoreApiRawProduct): Product {
  const minor = Number(raw.prices?.currency_minor_unit ?? 2);
  const price = formatStoreMinor(raw.prices?.price, minor);
  const regularPrice = formatStoreMinor(raw.prices?.regular_price || raw.prices?.price, minor);
  const salePrice = raw.on_sale ? formatStoreMinor(raw.prices?.sale_price, minor) : '';

  const mappedAttributes: ProductAttribute[] = (raw.attributes || []).map((attr) => ({
    id: attr.id,
    name: decodeHtmlEntities(sanitizePlainText(attr.name, 80)),
    slug: attr.taxonomy,
    variation: Boolean(attr.has_variations),
    visible: true,
    options: (attr.terms || []).map((t) => decodeHtmlEntities(sanitizePlainText(t.name, 80))),
  }));

  const mappedVariations: ProductVariation[] = (raw.variations || []).map((v) => ({
    id: v.id,
    sku: '',
    price,
    regular_price: regularPrice,
    sale_price: salePrice,
    on_sale: Boolean(raw.on_sale),
    stock_status: raw.is_in_stock ? 'instock' : 'outofstock',
    stock_quantity: null,
    attributes: (v.attributes || []).map((a) => ({
      name: decodeHtmlEntities(sanitizePlainText(a.name, 80)),
      option: decodeHtmlEntities(sanitizePlainText(a.value, 80)),
    })),
  }));

  return {
    id: raw.id,
    name: decodeHtmlEntities(sanitizePlainText(raw.name, 220)),
    slug: sanitizePlainText(raw.slug, 220),
    type: raw.type || 'simple',
    sku: sanitizePlainText(raw.sku, 80),
    price,
    regular_price: regularPrice,
    sale_price: salePrice,
    on_sale: Boolean(raw.on_sale),
    stock_status: raw.is_in_stock
      ? 'instock'
      : raw.is_on_backorder
        ? 'onbackorder'
        : 'outofstock',
    stock_quantity: null,
    manage_stock: false,
    featured: false,
    average_rating: String(raw.average_rating || '0'),
    rating_count: Number(raw.review_count || 0),
    short_description: decodeHtmlEntities(stripHtmlToText(raw.short_description || raw.description)),
    description: sanitizeHtmlContent(raw.description || raw.short_description),
    categories: (raw.categories || []).map((c) => ({
      id: c.id,
      name: decodeHtmlEntities(sanitizePlainText(c.name, 120)),
      slug: sanitizePlainText(c.slug, 120),
    })),
    images: (raw.images || []).map((img) => ({
      id: img.id,
      src: img.src,
      alt: decodeHtmlEntities(sanitizePlainText(img.alt || raw.name, 200)),
      name: img.name ? sanitizePlainText(img.name, 120) : undefined,
    })),
    attributes: mappedAttributes,
    variations: mappedVariations,
    related_ids: [],
  };
}

const inflightProductLists = new Map<string, Promise<ProductListResult>>();

export async function listProducts(params: ProductQueryParams = {}): Promise<ProductListResult> {
  assertWooConfiguredInProd();

  const page = Math.max(1, Number(params.page || 1));
  const perPage = Math.min(48, Math.max(1, Number(params.perPage || 12)));
  const search = sanitizePlainText(params.search, 120);
  const categorySlug = sanitizePlainText(params.category, 120);
  const sort = params.sort || 'featured';

  if (!isWooStoreConfigured()) {
    let items = [...DEV_PRODUCTS];
    const searchLower = search.toLowerCase();
    if (categorySlug) {
      items = items.filter((p) => p.categories.some((c) => c.slug === categorySlug));
    }
    if (searchLower) {
      items = items.filter(
        (p) =>
          p.name.toLowerCase().includes(searchLower) ||
          p.short_description.toLowerCase().includes(searchLower) ||
          p.sku.toLowerCase().includes(searchLower)
      );
    }
    if (params.featured) items = items.filter((p) => p.featured);
    if (params.inStockOnly) items = items.filter((p) => p.stock_status === 'instock');

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const start = (page - 1) * perPage;
    return {
      products: items.slice(start, start + perPage),
      total,
      totalPages,
      page,
      perPage,
      isDevFixture: true,
    };
  }

  let categoryId: number | undefined;
  if (categorySlug) {
    const cat = await getCategoryBySlug(categorySlug);
    if (!cat) {
      return { products: [], total: 0, totalPages: 1, page, perPage, isDevFixture: false };
    }
    categoryId = cat.id;
  }

  let orderby: string = 'menu_order';
  let order: 'asc' | 'desc' = 'asc';
  if (sort === 'newest') {
    orderby = 'date';
    order = 'desc';
  } else if (sort === 'price-asc') {
    orderby = 'price';
    order = 'asc';
  } else if (sort === 'price-desc') {
    orderby = 'price';
    order = 'desc';
  } else if (sort === 'rating') {
    orderby = 'rating';
    order = 'desc';
  } else if (sort === 'bestselling') {
    orderby = 'popularity';
    order = 'desc';
  }

  const cacheKey = `products:list:${JSON.stringify({
    page,
    perPage,
    categoryId,
    search,
    featured: params.featured,
    orderby,
    order,
    minPrice: params.minPrice,
    maxPrice: params.maxPrice,
    inStockOnly: params.inStockOnly,
  })}`;

  const cached = catalogCache.get<ProductListResult>(cacheKey);
  if (cached) return cached;

  const existingInflight = inflightProductLists.get(cacheKey);
  if (existingInflight) return existingInflight;

  const promise = (async (): Promise<ProductListResult> => {
    try {
      let result: ProductListResult | null = null;

      if (isWooRestConfigured()) {
        try {
          const { data, headers } = await wooRestRequest<WooRawProduct[]>('products', {
            query: {
              status: 'publish',
              page,
              per_page: perPage,
              category: categoryId,
              search: search || undefined,
              featured: params.featured ? true : undefined,
              orderby,
              order,
              min_price: params.minPrice,
              max_price: params.maxPrice,
              stock_status: params.inStockOnly ? 'instock' : undefined,
            },
          });

          const total = Number(headers.get('x-wp-total') || data.length);
          const totalPages = Math.max(1, Number(headers.get('x-wp-totalpages') || 1));
          result = {
            products: data.map(mapWooProduct),
            total,
            totalPages,
            page,
            perPage,
            isDevFixture: false,
          };
        } catch {
          // Fall back to public Store API if REST key lacks permissions or is blocked
        }
      }

      if (!result) {
        const { data, headers } = await wooStoreApiRequest<StoreApiRawProduct[]>('products', {
          query: {
            page,
            per_page: perPage,
            category: categoryId,
            search: search || undefined,
            featured: params.featured ? true : undefined,
            orderby,
            order,
            min_price:
              typeof params.minPrice === 'number' && !Number.isNaN(params.minPrice)
                ? Math.round(params.minPrice * 100)
                : undefined,
            max_price:
              typeof params.maxPrice === 'number' && !Number.isNaN(params.maxPrice)
                ? Math.round(params.maxPrice * 100)
                : undefined,
            stock_status: params.inStockOnly ? 'instock' : undefined,
          },
        });

        const total = Number(headers.get('x-wp-total') || data.length);
        const totalPages = Math.max(1, Number(headers.get('x-wp-totalpages') || 1));
        result = {
          products: data.map(mapStoreApiProduct),
          total,
          totalPages,
          page,
          perPage,
          isDevFixture: false,
        };
      }

      for (const p of result.products) {
        catalogCache.set(`products:id:${p.id}`, p, 1000 * 60 * 10);
        if (p.type !== 'variable') {
          catalogCache.set(`products:slug:${p.slug}`, p, 1000 * 60 * 10);
        }
      }

      catalogCache.set(cacheKey, result, 1000 * 60 * 10);
      return result;
    } finally {
      inflightProductLists.delete(cacheKey);
    }
  })();

  inflightProductLists.set(cacheKey, promise);
  return promise;
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  assertWooConfiguredInProd();
  const cleanSlug = sanitizePlainText(slug, 220);
  if (!cleanSlug) return null;

  if (!isWooStoreConfigured()) {
    return DEV_PRODUCTS.find((p) => p.slug === cleanSlug) || null;
  }

  const cacheKey = `products:slug:${cleanSlug}`;
  const cached = catalogCache.get<Product>(cacheKey);
  if (cached) return cached;

  let product: Product | null = null;

  if (isWooRestConfigured()) {
    try {
      const { data } = await wooRestRequest<WooRawProduct[]>('products', {
        query: { slug: cleanSlug, status: 'publish' },
      });
      if (data.length) {
        product = mapWooProduct(data[0]);
        if (product.type === 'variable') {
          product.variations = await getProductVariations(product.id);
        }
      }
    } catch {
      // fallback to Store API
    }
  }

  if (!product) {
    const { data } = await wooStoreApiRequest<StoreApiRawProduct[]>('products', {
      query: { slug: cleanSlug },
    });
    if (data.length) {
      product = mapStoreApiProduct(data[0]);
    }
  }

  if (product) {
    catalogCache.set(cacheKey, product, 1000 * 60 * 10);
  }
  return product;
}

export async function getProductById(id: number): Promise<Product | null> {
  assertWooConfiguredInProd();
  if (!id || Number.isNaN(id)) return null;

  if (!isWooStoreConfigured()) {
    return DEV_PRODUCTS.find((p) => p.id === id) || null;
  }

  const cacheKey = `products:id:${id}`;
  const cached = catalogCache.get<Product>(cacheKey);
  if (cached) return cached;

  let product: Product | null = null;

  if (isWooRestConfigured()) {
    try {
      const { data } = await wooRestRequest<WooRawProduct>(`products/${id}`);
      product = mapWooProduct(data);
      if (product.type === 'variable') {
        product.variations = await getProductVariations(product.id);
      }
    } catch {
      // fallback to Store API
    }
  }

  if (!product) {
    const { data } = await wooStoreApiRequest<StoreApiRawProduct>(`products/${id}`);
    product = mapStoreApiProduct(data);
  }

  catalogCache.set(cacheKey, product, 1000 * 60 * 10);
  return product;
}

export async function getRelatedProducts(product: Product): Promise<Product[]> {
  if (!isWooStoreConfigured()) {
    return DEV_PRODUCTS.filter((p) => product.related_ids.includes(p.id)).slice(0, 3);
  }

  const cacheKey = `products:related:${product.id}`;
  const cached = catalogCache.get<Product[]>(cacheKey);
  if (cached) return cached;

  const targetIds = product.related_ids.slice(0, 4);
  if (targetIds.length) {
    const cachedMatches = targetIds
      .map((id) => catalogCache.get<Product>(`products:id:${id}`))
      .filter((p): p is Product => Boolean(p));
    if (cachedMatches.length >= Math.min(3, targetIds.length)) {
      const sliced = cachedMatches.slice(0, 3);
      catalogCache.set(cacheKey, sliced, 1000 * 60 * 15);
      return sliced;
    }
  }

  if (isWooRestConfigured() && targetIds.length) {
    try {
      const { data } = await wooRestRequest<WooRawProduct[]>('products', {
        query: {
          include: targetIds.join(','),
          status: 'publish',
        },
      });
      const mapped = data.map(mapWooProduct);
      for (const p of mapped) {
        catalogCache.set(`products:id:${p.id}`, p, 1000 * 60 * 10);
        if (p.type !== 'variable') {
          catalogCache.set(`products:slug:${p.slug}`, p, 1000 * 60 * 10);
        }
      }
      catalogCache.set(cacheKey, mapped, 1000 * 60 * 15);
      return mapped;
    } catch {
      // fallback below
    }
  }

  const categorySlug = product.categories[0]?.slug;
  if (!categorySlug) return [];
  const res = await listProducts({ category: categorySlug, perPage: 4 });
  const related = res.products.filter((p) => p.id !== product.id).slice(0, 3);
  catalogCache.set(cacheKey, related, 1000 * 60 * 15);
  return related;
}

export async function getProductsByIds(rawIds: number[]): Promise<Product[]> {
  assertWooConfiguredInProd();
  const cleanIds = Array.from(
    new Set(rawIds.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))
  ).slice(0, 50);

  if (!cleanIds.length) return [];

  if (!isWooStoreConfigured()) {
    return DEV_PRODUCTS.filter((p) => cleanIds.includes(p.id));
  }

  const cacheKey = `products:ids:${cleanIds.slice().sort((a, b) => a - b).join(',')}`;
  const cached = catalogCache.get<Product[]>(cacheKey);
  if (cached) return cached;

  let products: Product[] = [];
  if (isWooRestConfigured()) {
    try {
      const { data } = await wooRestRequest<WooRawProduct[]>('products', {
        query: {
          include: cleanIds.join(','),
          per_page: 50,
          status: 'publish',
        },
      });
      products = data.map(mapWooProduct);
    } catch {
      // fall through to Store API / individual lookups
    }
  }

  if (!products.length) {
    const resolved = await Promise.all(cleanIds.map((id) => getProductById(id).catch(() => null)));
    products = resolved.filter((p): p is Product => Boolean(p));
  }

  catalogCache.set(cacheKey, products, 1000 * 60 * 10);
  return products;
}
