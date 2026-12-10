import crypto from 'crypto';
import { catalogCache } from '../cache';
import { getServerConfig, isDevFixtureMode, isWooRestConfigured } from '../config';
import { DEV_PRODUCTS, DEV_REVIEWS, devOrdersStore } from '../devFixtures';
import { UpstreamApiError, wooRestRequest } from '../httpClient';
import {
  sanitizeHtmlContent,
  sanitizePlainText,
  signAdminSessionToken,
  stripHtmlToText,
} from '../security';
import type {
  AdminAuthStatus,
  AdminCouponRecord,
  AdminOverviewMetrics,
  OrderRecord,
  Product,
  ProductReview,
} from '../../src/types/commerce';

let claimedAdminHash: { salt: string; hash: string } | null = null;

const devCouponsStore = new Map<number, AdminCouponRecord>([
  [
    901,
    {
      id: 901,
      code: 'WELCOME10',
      discount_type: 'percent',
      amount: '10',
      description: 'Welcome introductory skincare offer',
      usage_count: 14,
      usage_limit: 500,
      date_expires: null,
    },
  ],
]);
let nextDevCouponId = 902;

function timingSafeShaEqual(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const hashB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function hashPasscodeScrypt(passcode: string, saltHex: string): Buffer {
  return crypto.scryptSync(passcode, saltHex, 64);
}

export function getAdminAuthStatus(authenticated: boolean): AdminAuthStatus {
  const cfg = getServerConfig();
  if (cfg.admin.passcode) {
    return { authenticated, needsSetup: false, source: 'env' };
  }
  if (claimedAdminHash) {
    return { authenticated, needsSetup: false, source: 'claimed' };
  }
  return { authenticated, needsSetup: true, source: 'unconfigured' };
}

export function claimAdminPasscode(rawPasscode: string): { sessionToken: string } {
  const cfg = getServerConfig();
  if (cfg.admin.passcode) {
    throw new UpstreamApiError(
      'An administrator passcode is already configured via ADMIN_PASSCODE.',
      409,
      'ADMIN_ALREADY_CONFIGURED'
    );
  }
  if (claimedAdminHash) {
    throw new UpstreamApiError(
      'The administrator passcode has already been claimed on this server.',
      409,
      'ADMIN_ALREADY_CLAIMED'
    );
  }

  const passcode = String(rawPasscode || '').trim();
  if (passcode.length < 8) {
    throw new UpstreamApiError(
      'Administrator passcode must be at least 8 characters.',
      400,
      'VALIDATION_ERROR'
    );
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = hashPasscodeScrypt(passcode, salt).toString('hex');
  claimedAdminHash = { salt, hash };

  return { sessionToken: signAdminSessionToken() };
}

export function authenticateAdmin(rawPasscode: string): { sessionToken: string } {
  const cfg = getServerConfig();
  const passcode = String(rawPasscode || '').trim();

  if (!passcode) {
    throw new UpstreamApiError('Please enter your administrator passcode.', 400, 'VALIDATION_ERROR');
  }

  if (cfg.admin.passcode) {
    if (!timingSafeShaEqual(passcode, cfg.admin.passcode)) {
      throw new UpstreamApiError('Invalid administrator passcode.', 401, 'INVALID_ADMIN_CREDENTIALS');
    }
    return { sessionToken: signAdminSessionToken() };
  }

  if (!claimedAdminHash) {
    throw new UpstreamApiError(
      'Administrator passcode is not configured yet. Complete initial setup first.',
      409,
      'ADMIN_SETUP_REQUIRED'
    );
  }

  const candidate = hashPasscodeScrypt(passcode, claimedAdminHash.salt);
  const stored = Buffer.from(claimedAdminHash.hash, 'hex');
  if (candidate.length !== stored.length || !crypto.timingSafeEqual(candidate, stored)) {
    throw new UpstreamApiError('Invalid administrator passcode.', 401, 'INVALID_ADMIN_CREDENTIALS');
  }

  return { sessionToken: signAdminSessionToken() };
}

// --- WooCommerce Mapping Helpers ---

interface WooRawOrder {
  id: number;
  number: string;
  status: string;
  currency: string;
  currency_symbol: string;
  date_created: string;
  total: string;
  discount_total: string;
  shipping_total: string;
  total_tax: string;
  payment_method: string;
  payment_method_title: string;
  transaction_id: string;
  customer_note?: string;
  billing: OrderRecord['billing'];
  shipping: OrderRecord['shipping'];
  line_items: Array<{
    id: number;
    name: string;
    product_id: number;
    variation_id: number;
    quantity: number;
    sku: string;
    total: string;
    price: number;
    image?: { src?: string };
  }>;
}

function mapAdminOrder(raw: WooRawOrder): OrderRecord {
  const subtotalNum = (raw.line_items || []).reduce((sum, li) => sum + Number(li.total || 0), 0);
  return {
    id: raw.id,
    number: raw.number || String(raw.id),
    status: raw.status,
    currency: raw.currency || 'NGN',
    currency_symbol: raw.currency_symbol || '₦',
    date_created: raw.date_created,
    total: raw.total || '0',
    subtotal: String(subtotalNum),
    discount_total: raw.discount_total || '0',
    shipping_total: raw.shipping_total || '0',
    total_tax: raw.total_tax || '0',
    payment_method: raw.payment_method || '',
    payment_method_title: raw.payment_method_title || '',
    transaction_id: raw.transaction_id || '',
    customer_note: raw.customer_note,
    billing: raw.billing,
    shipping: raw.shipping,
    line_items: (raw.line_items || []).map((li) => ({
      id: li.id,
      name: li.name,
      product_id: li.product_id,
      variation_id: li.variation_id,
      quantity: li.quantity,
      sku: li.sku,
      total: li.total,
      price: li.price,
      image: li.image?.src,
    })),
  };
}

interface WooRawProductAdmin {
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
  related_ids: number[];
}

function mapAdminProduct(raw: WooRawProductAdmin): Product {
  return {
    id: raw.id,
    name: sanitizePlainText(raw.name, 220),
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
    short_description: stripHtmlToText(raw.short_description),
    description: sanitizeHtmlContent(raw.description),
    categories: (raw.categories || []).map((c) => ({
      id: c.id,
      name: sanitizePlainText(c.name, 120),
      slug: sanitizePlainText(c.slug, 120),
    })),
    images: (raw.images || []).map((img) => ({
      id: img.id,
      src: img.src,
      alt: sanitizePlainText(img.alt || raw.name, 200),
    })),
    attributes: [],
    variations: [],
    related_ids: raw.related_ids || [],
  };
}

interface WooRawReviewAdmin {
  id: number;
  product_id: number;
  product_name?: string;
  reviewer: string;
  reviewer_email?: string;
  review: string;
  rating: number;
  date_created: string;
  verified: boolean;
  status: 'approved' | 'hold' | 'spam' | 'trash';
}

function mapAdminReview(raw: WooRawReviewAdmin): ProductReview {
  return {
    id: raw.id,
    product_id: raw.product_id,
    product_name: raw.product_name ? sanitizePlainText(raw.product_name, 180) : undefined,
    reviewer: sanitizePlainText(raw.reviewer, 100),
    reviewer_email: raw.reviewer_email ? sanitizePlainText(raw.reviewer_email, 140) : undefined,
    review: stripHtmlToText(raw.review),
    rating: Math.min(5, Math.max(1, Number(raw.rating || 5))),
    date_created: raw.date_created,
    verified: Boolean(raw.verified),
    status: raw.status || 'approved',
  };
}

interface WooRawCouponAdmin {
  id: number;
  code: string;
  discount_type: 'percent' | 'fixed_cart' | 'fixed_product';
  amount: string;
  description: string;
  usage_count: number;
  usage_limit: number | null;
  date_expires: string | null;
}

function mapAdminCoupon(raw: WooRawCouponAdmin): AdminCouponRecord {
  return {
    id: raw.id,
    code: sanitizePlainText(raw.code, 60).toUpperCase(),
    discount_type: raw.discount_type || 'percent',
    amount: String(raw.amount || '0'),
    description: sanitizePlainText(raw.description || '', 240),
    usage_count: Number(raw.usage_count || 0),
    usage_limit: raw.usage_limit ?? null,
    date_expires: raw.date_expires || null,
  };
}

function assertRestForWrite(): void {
  if (!isDevFixtureMode() && !isWooRestConfigured()) {
    throw new UpstreamApiError(
      'WooCommerce Consumer Key & Secret are required for live store updates.',
      503,
      'WOOCOMMERCE_NOT_CONFIGURED'
    );
  }
}

// --- Overview Metrics ---

export async function getAdminOverview(): Promise<AdminOverviewMetrics> {
  if (isDevFixtureMode()) {
    const orders = Array.from(devOrdersStore.values()).sort(
      (a, b) => new Date(b.date_created).getTime() - new Date(a.date_created).getTime()
    );
    const revenueSampleTotal = orders.reduce((s, o) => s + Number(o.total || 0), 0);
    return {
      mode: 'development-fixture',
      currencyCode: 'NGN',
      currencySymbol: '₦',
      revenueSampleTotal,
      recentOrdersCount: orders.length,
      pendingOrdersCount: orders.filter((o) => o.status === 'pending' || o.status === 'on-hold').length,
      processingOrdersCount: orders.filter((o) => o.status === 'processing').length,
      completedOrdersCount: orders.filter((o) => o.status === 'completed').length,
      catalogProductCount: DEV_PRODUCTS.length,
      outOfStockCount: DEV_PRODUCTS.filter((p) => p.stock_status === 'outofstock').length,
      pendingReviewsCount: DEV_REVIEWS.filter((r) => r.status === 'hold').length,
      activeCouponsCount: devCouponsStore.size,
      recentOrders: orders.slice(0, 8),
      warnings: [],
    };
  }

  assertRestForWrite();
  const warnings: string[] = [];

  const [ordersRes, productsRes, reviewsHoldRes, couponsRes] = await Promise.allSettled([
    wooRestRequest<WooRawOrder[]>('orders', { query: { per_page: 25, orderby: 'date', order: 'desc' } }),
    wooRestRequest<WooRawProductAdmin[]>('products', { query: { per_page: 30, status: 'publish' } }),
    wooRestRequest<WooRawReviewAdmin[]>('products/reviews', { query: { status: 'hold', per_page: 20 } }),
    wooRestRequest<WooRawCouponAdmin[]>('coupons', { query: { per_page: 20 } }),
  ]);

  let orders: OrderRecord[] = [];
  let recentOrdersTotalHeader = 0;
  let currencyCode = 'NGN';
  let currencySymbol = '₦';

  if (ordersRes.status === 'fulfilled') {
    orders = ordersRes.value.data.map(mapAdminOrder);
    recentOrdersTotalHeader = Number(ordersRes.value.headers.get('x-wp-total') || orders.length);
    if (orders[0]) {
      currencyCode = orders[0].currency || 'NGN';
      currencySymbol = orders[0].currency_symbol || '₦';
    }
  } else {
    warnings.push('Orders scope could not be read with the current WooCommerce REST API key.');
  }

  let catalogProductCount = 0;
  let outOfStockCount = 0;
  if (productsRes.status === 'fulfilled') {
    catalogProductCount = Number(productsRes.value.headers.get('x-wp-total') || productsRes.value.data.length);
    outOfStockCount = productsRes.value.data.filter((p) => p.stock_status === 'outofstock').length;
  } else {
    warnings.push('Products inventory summary unavailable.');
  }

  let pendingReviewsCount = 0;
  if (reviewsHoldRes.status === 'fulfilled') {
    pendingReviewsCount = Number(
      reviewsHoldRes.value.headers.get('x-wp-total') || reviewsHoldRes.value.data.length
    );
  }

  let activeCouponsCount = 0;
  if (couponsRes.status === 'fulfilled') {
    activeCouponsCount = Number(
      couponsRes.value.headers.get('x-wp-total') || couponsRes.value.data.length
    );
  }

  const revenueSampleTotal = orders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'failed' && o.status !== 'refunded')
    .reduce((sum, o) => sum + Number(o.total || 0), 0);

  return {
    mode: 'live',
    currencyCode,
    currencySymbol,
    revenueSampleTotal,
    recentOrdersCount: recentOrdersTotalHeader,
    pendingOrdersCount: orders.filter((o) => o.status === 'pending' || o.status === 'on-hold').length,
    processingOrdersCount: orders.filter((o) => o.status === 'processing').length,
    completedOrdersCount: orders.filter((o) => o.status === 'completed').length,
    catalogProductCount,
    outOfStockCount,
    pendingReviewsCount,
    activeCouponsCount,
    recentOrders: orders.slice(0, 8),
    warnings,
  };
}

// --- Orders Management ---

export async function listAdminOrders(params: {
  page?: number;
  perPage?: number;
  status?: string;
  search?: string;
}): Promise<{ orders: OrderRecord[]; total: number; totalPages: number }> {
  const page = Math.max(1, Number(params.page || 1));
  const perPage = Math.min(50, Math.max(1, Number(params.perPage || 20)));
  const status = sanitizePlainText(params.status, 30);
  const search = sanitizePlainText(params.search, 120);

  if (isDevFixtureMode()) {
    let all = Array.from(devOrdersStore.values()).sort(
      (a, b) => new Date(b.date_created).getTime() - new Date(a.date_created).getTime()
    );
    if (status && status !== 'any') {
      all = all.filter((o) => o.status === status);
    }
    if (search) {
      const q = search.toLowerCase();
      all = all.filter(
        (o) =>
          o.number.toLowerCase().includes(q) ||
          `${o.billing.first_name} ${o.billing.last_name}`.toLowerCase().includes(q) ||
          (o.billing.email || '').toLowerCase().includes(q)
      );
    }
    const total = all.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const start = (page - 1) * perPage;
    return { orders: all.slice(start, start + perPage), total, totalPages };
  }

  assertRestForWrite();
  const { data, headers } = await wooRestRequest<WooRawOrder[]>('orders', {
    query: {
      page,
      per_page: perPage,
      status: status && status !== 'any' ? status : undefined,
      search: search || undefined,
      orderby: 'date',
      order: 'desc',
    },
  });

  return {
    orders: data.map(mapAdminOrder),
    total: Number(headers.get('x-wp-total') || data.length),
    totalPages: Math.max(1, Number(headers.get('x-wp-totalpages') || 1)),
  };
}

const ALLOWED_ORDER_STATUSES = new Set([
  'pending',
  'processing',
  'on-hold',
  'completed',
  'cancelled',
  'refunded',
]);

export async function updateAdminOrderStatus(orderId: number, rawStatus: string): Promise<OrderRecord> {
  const id = Number(orderId);
  const status = sanitizePlainText(rawStatus, 30).toLowerCase();
  if (!Number.isInteger(id) || id <= 0) {
    throw new UpstreamApiError('Invalid order ID.', 400, 'VALIDATION_ERROR');
  }
  if (!ALLOWED_ORDER_STATUSES.has(status)) {
    throw new UpstreamApiError('Invalid order status value.', 400, 'VALIDATION_ERROR');
  }

  if (isDevFixtureMode()) {
    const order = devOrdersStore.get(id);
    if (!order) throw new UpstreamApiError('Order not found.', 404, 'ORDER_NOT_FOUND');
    order.status = status;
    return order;
  }

  assertRestForWrite();
  const { data } = await wooRestRequest<WooRawOrder>(`orders/${id}`, {
    method: 'PUT',
    body: { status },
  });
  return mapAdminOrder(data);
}

// --- Products Inventory & Pricing ---

export async function listAdminProducts(params: {
  page?: number;
  perPage?: number;
  search?: string;
  stockStatus?: string;
}): Promise<{ products: Product[]; total: number; totalPages: number }> {
  const page = Math.max(1, Number(params.page || 1));
  const perPage = Math.min(40, Math.max(1, Number(params.perPage || 20)));
  const search = sanitizePlainText(params.search, 120);
  const stockStatus = sanitizePlainText(params.stockStatus, 24);

  if (isDevFixtureMode()) {
    let items = [...DEV_PRODUCTS];
    if (stockStatus && stockStatus !== 'all') {
      items = items.filter((p) => p.stock_status === stockStatus);
    }
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
      );
    }
    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const start = (page - 1) * perPage;
    return { products: items.slice(start, start + perPage), total, totalPages };
  }

  assertRestForWrite();
  const { data, headers } = await wooRestRequest<WooRawProductAdmin[]>('products', {
    query: {
      page,
      per_page: perPage,
      search: search || undefined,
      stock_status: stockStatus && stockStatus !== 'all' ? stockStatus : undefined,
      orderby: 'date',
      order: 'desc',
    },
  });

  return {
    products: data.map(mapAdminProduct),
    total: Number(headers.get('x-wp-total') || data.length),
    totalPages: Math.max(1, Number(headers.get('x-wp-totalpages') || 1)),
  };
}

export async function updateAdminProduct(
  productId: number,
  input: {
    regular_price?: string;
    sale_price?: string;
    stock_status?: 'instock' | 'outofstock' | 'onbackorder';
    stock_quantity?: number | null;
    featured?: boolean;
  }
): Promise<Product> {
  const id = Number(productId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new UpstreamApiError('Invalid product ID.', 400, 'VALIDATION_ERROR');
  }

  const updateBody: Record<string, unknown> = {};
  if (input.regular_price !== undefined) {
    const cleanPrice = String(input.regular_price).trim();
    if (cleanPrice && !/^\d+(\.\d{1,2})?$/.test(cleanPrice)) {
      throw new UpstreamApiError('Regular price must be a valid positive amount.', 400, 'VALIDATION_ERROR');
    }
    updateBody.regular_price = cleanPrice;
  }
  if (input.sale_price !== undefined) {
    const cleanSale = String(input.sale_price).trim();
    if (cleanSale && !/^\d+(\.\d{1,2})?$/.test(cleanSale)) {
      throw new UpstreamApiError('Sale price must be a valid positive amount or empty.', 400, 'VALIDATION_ERROR');
    }
    updateBody.sale_price = cleanSale;
  }
  if (input.stock_status !== undefined) {
    if (!['instock', 'outofstock', 'onbackorder'].includes(input.stock_status)) {
      throw new UpstreamApiError('Invalid stock status.', 400, 'VALIDATION_ERROR');
    }
    updateBody.stock_status = input.stock_status;
  }
  if (input.stock_quantity !== undefined) {
    if (input.stock_quantity === null) {
      updateBody.manage_stock = false;
      updateBody.stock_quantity = null;
    } else {
      const qty = Math.max(0, Math.round(Number(input.stock_quantity)));
      updateBody.manage_stock = true;
      updateBody.stock_quantity = qty;
    }
  }
  if (typeof input.featured === 'boolean') {
    updateBody.featured = input.featured;
  }

  if (Object.keys(updateBody).length === 0) {
    throw new UpstreamApiError('No valid product updates provided.', 400, 'VALIDATION_ERROR');
  }

  if (isDevFixtureMode()) {
    const product = DEV_PRODUCTS.find((p) => p.id === id);
    if (!product) throw new UpstreamApiError('Product not found.', 404, 'PRODUCT_NOT_FOUND');
    if (typeof updateBody.regular_price === 'string' && updateBody.regular_price) {
      product.regular_price = updateBody.regular_price;
    }
    if (typeof updateBody.sale_price === 'string') {
      product.sale_price = updateBody.sale_price;
      product.on_sale = Boolean(updateBody.sale_price);
    }
    product.price = product.sale_price || product.regular_price;
    if (typeof updateBody.stock_status === 'string') {
      product.stock_status = updateBody.stock_status as Product['stock_status'];
    }
    if ('stock_quantity' in updateBody) {
      product.stock_quantity = (updateBody.stock_quantity as number | null) ?? null;
    }
    if (typeof updateBody.featured === 'boolean') {
      product.featured = updateBody.featured;
    }
    catalogCache.invalidatePrefix('products:');
    return product;
  }

  assertRestForWrite();
  const { data } = await wooRestRequest<WooRawProductAdmin>(`products/${id}`, {
    method: 'PUT',
    body: updateBody,
  });

  catalogCache.invalidatePrefix('products:');
  return mapAdminProduct(data);
}

// --- Reviews Moderation ---

export async function listAdminReviews(params: {
  status?: 'all' | 'hold' | 'approved' | 'spam';
}): Promise<ProductReview[]> {
  const status = params.status || 'all';

  if (isDevFixtureMode()) {
    return status === 'all'
      ? [...DEV_REVIEWS]
      : DEV_REVIEWS.filter((r) => r.status === status);
  }

  assertRestForWrite();
  const { data } = await wooRestRequest<WooRawReviewAdmin[]>('products/reviews', {
    query: {
      status,
      per_page: 30,
    },
  });
  return data.map(mapAdminReview);
}

export async function updateAdminReviewStatus(
  reviewId: number,
  rawStatus: string
): Promise<ProductReview> {
  const id = Number(reviewId);
  const status = sanitizePlainText(rawStatus, 20).toLowerCase() as
    | 'approved'
    | 'hold'
    | 'spam'
    | 'trash';

  if (!Number.isInteger(id) || id <= 0) {
    throw new UpstreamApiError('Invalid review ID.', 400, 'VALIDATION_ERROR');
  }
  if (!['approved', 'hold', 'spam', 'trash'].includes(status)) {
    throw new UpstreamApiError('Invalid review status.', 400, 'VALIDATION_ERROR');
  }

  if (isDevFixtureMode()) {
    const rev = DEV_REVIEWS.find((r) => r.id === id);
    if (!rev) throw new UpstreamApiError('Review not found.', 404, 'REVIEW_NOT_FOUND');
    rev.status = status;
    catalogCache.invalidatePrefix('reviews:');
    return rev;
  }

  assertRestForWrite();
  const { data } = await wooRestRequest<WooRawReviewAdmin>(`products/reviews/${id}`, {
    method: 'PUT',
    body: { status },
  });

  catalogCache.invalidatePrefix('reviews:');
  return mapAdminReview(data);
}

// --- Coupons ---

export async function listAdminCoupons(): Promise<AdminCouponRecord[]> {
  if (isDevFixtureMode()) {
    return Array.from(devCouponsStore.values());
  }

  assertRestForWrite();
  const { data } = await wooRestRequest<WooRawCouponAdmin[]>('coupons', {
    query: { per_page: 40, orderby: 'date', order: 'desc' },
  });
  return data.map(mapAdminCoupon);
}

export async function createAdminCoupon(input: {
  code: string;
  discount_type: 'percent' | 'fixed_cart' | 'fixed_product';
  amount: string;
  description?: string;
  usage_limit?: number | null;
  date_expires?: string | null;
}): Promise<AdminCouponRecord> {
  const code = sanitizePlainText(input.code, 40).toUpperCase().replace(/\s+/g, '');
  const amount = String(input.amount || '').trim();
  const discountType = input.discount_type || 'percent';

  if (!code || code.length < 3) {
    throw new UpstreamApiError('Coupon code must be at least 3 characters.', 400, 'VALIDATION_ERROR');
  }
  if (!/^\d+(\.\d{1,2})?$/.test(amount) || Number(amount) <= 0) {
    throw new UpstreamApiError('Coupon discount amount must be greater than zero.', 400, 'VALIDATION_ERROR');
  }
  if (!['percent', 'fixed_cart', 'fixed_product'].includes(discountType)) {
    throw new UpstreamApiError('Invalid coupon discount type.', 400, 'VALIDATION_ERROR');
  }

  if (isDevFixtureMode()) {
    const created: AdminCouponRecord = {
      id: nextDevCouponId++,
      code,
      discount_type: discountType,
      amount,
      description: sanitizePlainText(input.description, 200),
      usage_count: 0,
      usage_limit: input.usage_limit ? Number(input.usage_limit) : null,
      date_expires: input.date_expires ? sanitizePlainText(input.date_expires, 40) : null,
    };
    devCouponsStore.set(created.id, created);
    return created;
  }

  assertRestForWrite();
  const { data } = await wooRestRequest<WooRawCouponAdmin>('coupons', {
    method: 'POST',
    body: {
      code,
      discount_type: discountType,
      amount,
      description: sanitizePlainText(input.description, 200),
      usage_limit: input.usage_limit ? Number(input.usage_limit) : undefined,
      date_expires: input.date_expires ? sanitizePlainText(input.date_expires, 40) : undefined,
    },
  });
  return mapAdminCoupon(data);
}

export async function deleteAdminCoupon(couponId: number): Promise<{ deleted: boolean }> {
  const id = Number(couponId);
  if (!Number.isInteger(id) || id <= 0) {
    throw new UpstreamApiError('Invalid coupon ID.', 400, 'VALIDATION_ERROR');
  }

  if (isDevFixtureMode()) {
    const existed = devCouponsStore.delete(id);
    if (!existed) throw new UpstreamApiError('Coupon not found.', 404, 'COUPON_NOT_FOUND');
    return { deleted: true };
  }

  assertRestForWrite();
  await wooRestRequest(`coupons/${id}`, {
    method: 'DELETE',
    query: { force: true },
  });
  return { deleted: true };
}

export function clearStorefrontCatalogCache(): { cleared: boolean; timestamp: string } {
  catalogCache.clearAll();
  return { cleared: true, timestamp: new Date().toISOString() };
}
