import express, { type NextFunction, type Request, type Response } from 'express';
import {
  getServerConfig,
  isDevFixtureMode,
  isNombaConfigured,
  isWooRestConfigured,
} from '../config';
import { fetchWithTimeout, UpstreamApiError } from '../httpClient';
import {
  ADMIN_SESSION_COOKIE_NAME,
  CART_COOKIE_NAME,
  clearHttpOnlyCookie,
  createRateLimiter,
  extractAdminSessionFromRequest,
  extractSessionFromRequest,
  parseCookies,
  requireAuthenticatedAdmin,
  requireAuthenticatedCustomer,
  requireCsrfProtection,
  sanitizeEmail,
  sanitizePlainText,
  SESSION_COOKIE_NAME,
  setHttpOnlyCookie,
  type SessionPayload,
} from '../security';
import {
  authenticateAdmin,
  claimAdminPasscode,
  clearStorefrontCatalogCache,
  createAdminCoupon,
  deleteAdminCoupon,
  getAdminAuthStatus,
  getAdminOverview,
  listAdminCoupons,
  listAdminOrders,
  listAdminProducts,
  listAdminReviews,
  updateAdminOrderStatus,
  updateAdminProduct,
  updateAdminReviewStatus,
} from '../services/adminService';
import {
  addCartItem,
  applyCouponToCart,
  getCart,
  removeCouponFromCart,
  selectCartShippingRate,
  updateCartCustomer,
  updateCartItemQuantity,
} from '../services/cartService';
import { getCategoryBySlug, listCategories } from '../services/categoryService';
import { submitCheckoutOrder } from '../services/checkoutService';
import { validateCouponCode } from '../services/couponService';
import { getExchangeRates } from '../services/currencyService';
import {
  createShippingZone,
  deleteShippingZone,
  getShippingCountries,
  getShippingZones,
  updateShippingZone,
} from '../services/shippingService';
import {
  authenticateCustomer,
  getCustomerById,
  getCustomerWishlist,
  registerCustomer,
  requestPasswordReset,
  saveCustomerWishlist,
  updateCustomerProfile,
} from '../services/customerService';
import {
  getCustomerOrderDetail,
  listCustomerOrders,
  lookupGuestOrder,
} from '../services/orderService';
import {
  initiateNombaPayment,
  inspectPaymentGateways,
  verifyAndSettleNombaTransaction,
} from '../services/paymentService';
import {
  getProductBySlug,
  getProductsByIds,
  getRelatedProducts,
  listProducts,
} from '../services/productService';
import { listReviews, submitProductReview } from '../services/reviewService';
import { listShippingZones } from '../services/shippingService';
import { processNombaWebhook, processWooCommerceWebhook } from '../services/webhookService';
import type { IntegrationHealthStatus } from '../../src/types/commerce';

type AuthedRequest = Request & { customerSession?: SessionPayload };

const authRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 12,
  message: 'Too many authentication attempts. Please wait a minute before trying again.',
});

const checkoutRateLimit = createRateLimiter({
  windowMs: 60 * 1000,
  max: 15,
  message: 'Too many checkout requests. Please wait briefly.',
});

const reviewRateLimit = createRateLimiter({
  windowMs: 5 * 60 * 1000,
  max: 8,
  message: 'Please wait a few minutes before submitting another review.',
});

function getCartTokenFromRequest(req: Request): string | undefined {
  const headerToken = req.headers['x-cart-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  const cookies = parseCookies(req.headers.cookie);
  return cookies[CART_COOKIE_NAME];
}

function sendError(res: Response, err: unknown): void {
  if (err instanceof UpstreamApiError) {
    res.status(err.statusCode).json({ error: err.message, code: err.code });
    return;
  }
  const status = (err as { statusCode?: number })?.statusCode || 500;
  const message =
    err instanceof Error && status < 500
      ? err.message
      : 'An unexpected storefront error occurred. Please try again.';
  res.status(status).json({ error: message });
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  // Enforce CSRF protection on browser-originated mutating API routes
  router.use(requireCsrfProtection);

  // Never publicly cache private or transactional API responses by default
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  // --- Integration Health Check ---
  router.get('/health', async (_req, res) => {
    const cfg = getServerConfig();
    const wooRest = isWooRestConfigured(cfg);
    const nombaReady = isNombaConfigured(cfg);

    let reachable = false;
    let storeName: string | undefined;
    let currency: string | undefined;
    let wooError: string | undefined;

    if (cfg.woo.storeUrl) {
      try {
        const resp = await fetchWithTimeout(`${cfg.woo.storeUrl}/wp-json/wc/store/v1/cart`, {}, 35000);
        if (resp.ok) {
          reachable = true;
          const json = (await resp.json()) as {
            totals?: { currency_code?: string };
          };
          currency = json?.totals?.currency_code;
          storeName = 'Kira Secret Skincare (WooCommerce)';
        } else {
          wooError = `Store API responded with HTTP ${resp.status}`;
        }
      } catch (err) {
        wooError = err instanceof Error ? err.message : 'Store unreachable';
      }
    }

    const missingNomba: string[] = [];
    if (!cfg.nomba.clientId) missingNomba.push('NOMBA_CLIENT_ID');
    if (!cfg.nomba.secretKey) missingNomba.push('NOMBA_SECRET_KEY');
    if (!cfg.nomba.accountId) missingNomba.push('NOMBA_ACCOUNT_ID');

    const status: IntegrationHealthStatus = {
      mode: cfg.woo.storeUrl ? 'live' : 'development-fixture',
      environment: cfg.nodeEnv,
      woocommerce: {
        storeUrlConfigured: Boolean(cfg.woo.storeUrl),
        restApiConfigured: wooRest,
        reachable,
        storeName,
        currency,
        error: wooError,
      },
      nomba: {
        configured: nombaReady,
        supportsStoreApi: false,
        bridgeMode: nombaReady ? 'server-bridge' : 'unconfigured',
        missingVariables: missingNomba,
      },
      wordpressAuth: {
        configured: Boolean(cfg.wordpress.jwtEndpoint || wooRest),
        method: isDevFixtureMode(cfg)
          ? 'development-fixture'
          : cfg.wordpress.jwtEndpoint
            ? 'jwt-or-wp-rest'
            : 'woocommerce-bridge',
      },
      webhooks: {
        secretConfigured: Boolean(cfg.woo.webhookSecret),
        endpoints: ['/api/webhooks/woocommerce', '/api/webhooks/nomba'],
      },
    };

    res.json(status);
  });

  // --- Catalog: Categories ---
  router.get('/categories', async (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=300');
      const categories = await listCategories();
      res.json({ categories });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/categories/:slug', async (req, res) => {
    try {
      const category = await getCategoryBySlug(req.params.slug);
      if (!category) {
        res.status(404).json({ error: 'Category not found.' });
        return;
      }
      res.json({ category });
    } catch (err) {
      sendError(res, err);
    }
  });

  // --- Catalog: Products ---
  router.get('/products', async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=180');
      const result = await listProducts({
        page: req.query.page ? Number(req.query.page) : 1,
        perPage: req.query.perPage ? Number(req.query.perPage) : 12,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        featured: req.query.featured === 'true',
        sort: (req.query.sort as 'featured' | 'newest' | 'price-asc' | 'price-desc' | 'rating' | 'bestselling') || 'featured',
        minPrice: req.query.minPrice ? Number(req.query.minPrice) : undefined,
        maxPrice: req.query.maxPrice ? Number(req.query.maxPrice) : undefined,
        inStockOnly: req.query.inStock === 'true',
      });
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/products/by-ids', async (req, res) => {
    try {
      const raw = typeof req.query.ids === 'string' ? req.query.ids : '';
      const ids = raw
        .split(',')
        .map((v) => Number(v.trim()))
        .filter((n) => Number.isInteger(n) && n > 0);
      const products = await getProductsByIds(ids);
      res.json({ products });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/products/:slug', async (req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=180');
      const product = await getProductBySlug(req.params.slug);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      const [related, reviews] = await Promise.all([
        getRelatedProducts(product).catch(() => []),
        product.rating_count > 0 ? listReviews(product.id).catch(() => []) : Promise.resolve([]),
      ]);
      res.json({ product, related, reviews });
    } catch (err) {
      sendError(res, err);
    }
  });

  // --- Reviews ---
  router.get('/reviews', async (req, res) => {
    try {
      const productId = req.query.productId ? Number(req.query.productId) : undefined;
      const reviews = await listReviews(productId);
      res.json({ reviews });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/reviews', reviewRateLimit, async (req, res) => {
    try {
      const { productId, reviewer, reviewerEmail, review, rating } = req.body as {
        productId?: number;
        reviewer?: string;
        reviewerEmail?: string;
        review?: string;
        rating?: number;
      };
      const created = await submitProductReview({
        productId: Number(productId),
        reviewer: reviewer || '',
        reviewerEmail: reviewerEmail || '',
        review: review || '',
        rating: Number(rating || 5),
      });
      res.status(201).json({
        review: created,
        message: 'Thank you. Your review has been submitted for moderation.',
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  // --- Store API Cart & Coupons & Shipping ---
  router.get('/cart', async (req, res) => {
    try {
      const token = getCartTokenFromRequest(req);
      const result = await getCart(token);
      if (result.cartToken) {
        setHttpOnlyCookie(res, req, CART_COOKIE_NAME, result.cartToken, 60 * 60 * 24 * 14);
      }
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/cart/add', async (req, res) => {
    try {
      const token = getCartTokenFromRequest(req);
      const { productId, variationId, quantity } = req.body as {
        productId?: number;
        variationId?: number;
        quantity?: number;
      };
      const result = await addCartItem(token, {
        productId: Number(productId),
        variationId: variationId ? Number(variationId) : undefined,
        quantity: Number(quantity || 1),
      });
      if (result.cartToken) {
        setHttpOnlyCookie(res, req, CART_COOKIE_NAME, result.cartToken, 60 * 60 * 24 * 14);
      }
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/cart/update', async (req, res) => {
    try {
      const token = getCartTokenFromRequest(req);
      const { key, quantity } = req.body as { key?: string; quantity?: number };
      const result = await updateCartItemQuantity(token, key || '', Number(quantity ?? 1));
      if (result.cartToken) {
        setHttpOnlyCookie(res, req, CART_COOKIE_NAME, result.cartToken, 60 * 60 * 24 * 14);
      }
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/cart/apply-coupon', async (req, res) => {
    try {
      const token = getCartTokenFromRequest(req);
      const { code } = req.body as { code?: string };
      const result = await applyCouponToCart(token, code || '');
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/cart/remove-coupon', async (req, res) => {
    try {
      const token = getCartTokenFromRequest(req);
      const { code } = req.body as { code?: string };
      const result = await removeCouponFromCart(token, code || '');
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/coupons/validate', async (req, res) => {
    try {
      const { code } = req.body as { code?: string };
      const result = await validateCouponCode(code || '');
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/shipping/zones', async (_req, res) => {
    try {
      const zones = await listShippingZones();
      res.json({ zones });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/cart/select-shipping', async (req, res) => {
    try {
      const token = getCartTokenFromRequest(req);
      const { rateId } = req.body as { rateId?: string };
      const result = await selectCartShippingRate(token, rateId || '');
      if (result.cartToken) {
        setHttpOnlyCookie(res, req, CART_COOKIE_NAME, result.cartToken, 60 * 60 * 24 * 14);
      }
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/cart/update-customer', async (req, res) => {
    try {
      const token = getCartTokenFromRequest(req);
      const result = await updateCartCustomer(token, req.body || {});
      if (result.cartToken) {
        setHttpOnlyCookie(res, req, CART_COOKIE_NAME, result.cartToken, 60 * 60 * 24 * 14);
      }
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  // --- Payment Gateways & Checkout ---
  router.get('/payment/gateways', async (_req, res) => {
    try {
      const gateways = await inspectPaymentGateways();
      res.json({ gateways });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/checkout', checkoutRateLimit, async (req, res) => {
    try {
      const session = extractSessionFromRequest(req);
      const token = getCartTokenFromRequest(req);
      const { billing, shipping, shipToDifferentAddress, customerNote, paymentMethod } = req.body;

      const checkoutResult = await submitCheckoutOrder({
        cartToken: token,
        customerId: session?.customerId,
        billing,
        shipping,
        shipToDifferentAddress,
        customerNote,
        paymentMethod,
      });

      if (checkoutResult.cartToken) {
        setHttpOnlyCookie(res, req, CART_COOKIE_NAME, checkoutResult.cartToken, 60 * 60 * 24 * 14);
      }

      res.status(201).json(checkoutResult);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/payment/nomba/initiate', checkoutRateLimit, async (req, res) => {
    try {
      const cfg = getServerConfig();
      const { orderId, email } = req.body as { orderId?: number; email?: string };
      const callbackUrl = `${cfg.siteUrl}/checkout/verify?orderId=${Number(orderId)}`;
      const payment = await initiateNombaPayment({
        orderId: Number(orderId),
        customerEmail: sanitizeEmail(email),
        callbackUrl,
      });
      res.json(payment);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/payment/nomba/verify', checkoutRateLimit, async (req, res) => {
    try {
      const { orderId, orderReference } = req.body as {
        orderId?: number;
        orderReference?: string;
      };
      const verification = await verifyAndSettleNombaTransaction({
        orderId: Number(orderId),
        orderReference: orderReference || '',
      });
      res.json(verification);
    } catch (err) {
      sendError(res, err);
    }
  });

  // --- Customer Authentication & Account ---
  router.get('/auth/session', async (req, res) => {
    try {
      const session = extractSessionFromRequest(req);
      if (!session) {
        res.json({ authenticated: false, customer: null });
        return;
      }
      const customer = await getCustomerById(session.customerId);
      if (!customer) {
        res.json({ authenticated: false, customer: null });
        return;
      }
      res.json({ authenticated: true, customer });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/auth/login', authRateLimit, async (req, res) => {
    try {
      const { email, password } = req.body as { email?: string; password?: string };
      const { customer, sessionToken } = await authenticateCustomer({
        emailOrUsername: email || '',
        password: password || '',
      });
      setHttpOnlyCookie(res, req, SESSION_COOKIE_NAME, sessionToken);
      res.json({ customer, sessionToken });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/auth/register', authRateLimit, async (req, res) => {
    try {
      const { email, password, firstName, lastName } = req.body as {
        email?: string;
        password?: string;
        firstName?: string;
        lastName?: string;
      };
      const { customer, sessionToken } = await registerCustomer({
        email: email || '',
        password: password || '',
        firstName: firstName || '',
        lastName: lastName || '',
      });
      setHttpOnlyCookie(res, req, SESSION_COOKIE_NAME, sessionToken);
      res.status(201).json({ customer, sessionToken });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/auth/logout', (req, res) => {
    clearHttpOnlyCookie(res, req, SESSION_COOKIE_NAME);
    res.json({ loggedOut: true });
  });

  router.post('/auth/password-reset', authRateLimit, async (req, res) => {
    try {
      const { email } = req.body as { email?: string };
      const result = await requestPasswordReset(email || '');
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.put('/account/profile', requireAuthenticatedCustomer, async (req: AuthedRequest, res) => {
    try {
      const session = req.customerSession!;
      const updated = await updateCustomerProfile(session.customerId, req.body);
      res.json({ customer: updated });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/account/orders', requireAuthenticatedCustomer, async (req: AuthedRequest, res) => {
    try {
      const session = req.customerSession!;
      const orders = await listCustomerOrders(session.customerId);
      res.json({ orders });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/account/orders/:id', requireAuthenticatedCustomer, async (req: AuthedRequest, res) => {
    try {
      const session = req.customerSession!;
      const order = await getCustomerOrderDetail(Number(req.params.id), session.customerId);
      res.json({ order });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/account/wishlist', requireAuthenticatedCustomer, async (req: AuthedRequest, res) => {
    try {
      const session = req.customerSession!;
      const productIds = await getCustomerWishlist(session.customerId);
      res.json({ productIds });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.put('/account/wishlist', requireAuthenticatedCustomer, async (req: AuthedRequest, res) => {
    try {
      const session = req.customerSession!;
      const { productIds } = req.body as { productIds?: number[] };
      const saved = await saveCustomerWishlist(session.customerId, Array.isArray(productIds) ? productIds : []);
      res.json({ productIds: saved });
    } catch (err) {
      sendError(res, err);
    }
  });

  // --- Guest / Quick Order Status Lookup (requires both Order Number + exact Billing Email) ---
  router.post('/orders/lookup', authRateLimit, async (req, res) => {
    try {
      const { orderNumber, email } = req.body as { orderNumber?: string; email?: string };
      const order = await lookupGuestOrder({
        orderNumber: sanitizePlainText(orderNumber, 40),
        email: sanitizeEmail(email),
      });
      res.json({ order });
    } catch (err) {
      sendError(res, err);
    }
  });

  // --- Store Admin Authentication & Live Store Management ---
  router.get('/admin/session', (req, res) => {
    const adminSession = extractAdminSessionFromRequest(req);
    res.json(getAdminAuthStatus(Boolean(adminSession)));
  });

  router.post('/admin/claim', authRateLimit, (req, res) => {
    try {
      const { passcode } = req.body as { passcode?: string };
      const { sessionToken } = claimAdminPasscode(passcode || '');
      setHttpOnlyCookie(res, req, ADMIN_SESSION_COOKIE_NAME, sessionToken, 60 * 60 * 12);
      res.status(201).json({
        ...getAdminAuthStatus(true),
        sessionToken,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/admin/login', authRateLimit, (req, res) => {
    try {
      const { passcode } = req.body as { passcode?: string };
      const { sessionToken } = authenticateAdmin(passcode || '');
      setHttpOnlyCookie(res, req, ADMIN_SESSION_COOKIE_NAME, sessionToken, 60 * 60 * 12);
      res.json({
        ...getAdminAuthStatus(true),
        sessionToken,
      });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/admin/logout', (req, res) => {
    clearHttpOnlyCookie(res, req, ADMIN_SESSION_COOKIE_NAME);
    res.json({ loggedOut: true });
  });

  router.get('/admin/overview', requireAuthenticatedAdmin, async (_req, res) => {
    try {
      const overview = await getAdminOverview();
      res.json({ overview });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/admin/orders', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const result = await listAdminOrders({
        page: req.query.page ? Number(req.query.page) : 1,
        perPage: req.query.perPage ? Number(req.query.perPage) : 20,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
      });
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.put('/admin/orders/:id', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const { status } = req.body as { status?: string };
      const order = await updateAdminOrderStatus(Number(req.params.id), status || '');
      res.json({ order });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/admin/products', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const result = await listAdminProducts({
        page: req.query.page ? Number(req.query.page) : 1,
        perPage: req.query.perPage ? Number(req.query.perPage) : 20,
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        stockStatus: typeof req.query.stockStatus === 'string' ? req.query.stockStatus : undefined,
      });
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.put('/admin/products/:id', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const product = await updateAdminProduct(Number(req.params.id), req.body || {});
      res.json({ product });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/admin/reviews', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const status = typeof req.query.status === 'string'
        ? (req.query.status as 'all' | 'hold' | 'approved' | 'spam')
        : 'all';
      const reviews = await listAdminReviews({ status });
      res.json({ reviews });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.put('/admin/reviews/:id', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const { status } = req.body as { status?: string };
      const review = await updateAdminReviewStatus(Number(req.params.id), status || '');
      res.json({ review });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/admin/coupons', requireAuthenticatedAdmin, async (_req, res) => {
    try {
      const coupons = await listAdminCoupons();
      res.json({ coupons });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/admin/coupons', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const coupon = await createAdminCoupon(req.body || {});
      res.status(201).json({ coupon });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.delete('/admin/coupons/:id', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const result = await deleteAdminCoupon(Number(req.params.id));
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/admin/cache/clear', requireAuthenticatedAdmin, (_req, res) => {
    res.json(clearStorefrontCatalogCache());
  });

  // --- Multi-Currency Exchange Rates ---
  router.get('/currency/rates', async (_req, res) => {
    try {
      const rates = await getExchangeRates();
      res.setHeader('Cache-Control', 'public, max-age=1800, stale-while-revalidate=7200');
      res.json(rates);
    } catch (err) {
      sendError(res, err);
    }
  });

  // --- Shipping Countries & Zones (Public & Admin) ---
  router.get('/shipping/countries', (_req, res) => {
    try {
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.json({ countries: getShippingCountries() });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/admin/shipping/zones', requireAuthenticatedAdmin, async (_req, res) => {
    try {
      const zones = await getShippingZones();
      res.json({ zones, countries: getShippingCountries() });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/admin/shipping/zones', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const name = sanitizePlainText(req.body?.name, 100);
      if (!name) {
        res.status(400).json({ error: 'Shipping zone name is required.' });
        return;
      }
      const zones = await createShippingZone({ name, regions: req.body?.regions });
      res.json({ success: true, zones });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.put('/admin/shipping/zones/:id', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const zoneId = Number(req.params.id);
      const zones = await updateShippingZone(zoneId, req.body);
      res.json({ success: true, zones });
    } catch (err) {
      sendError(res, err);
    }
  });

  router.delete('/admin/shipping/zones/:id', requireAuthenticatedAdmin, async (req, res) => {
    try {
      const zoneId = Number(req.params.id);
      const zones = await deleteShippingZone(zoneId);
      res.json({ success: true, zones });
    } catch (err) {
      sendError(res, err);
    }
  });

  // --- Contact & Newsletter ---
  router.post('/contact', reviewRateLimit, (req, res) => {
    const name = sanitizePlainText(req.body?.name, 100);
    const email = sanitizeEmail(req.body?.email);
    const message = sanitizePlainText(req.body?.message, 2000);

    if (!name || !email || !message) {
      res.status(400).json({ error: 'Please provide your name, email address, and message.' });
      return;
    }

    res.json({
      accepted: true,
      message: 'Thank you for reaching out. Our skincare concierge will respond within 1 business day.',
    });
  });

  router.post('/newsletter', reviewRateLimit, (req, res) => {
    const email = sanitizeEmail(req.body?.email);
    if (!email) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    res.json({
      subscribed: true,
      message: 'Thank you for subscribing to Kira Secret Skincare updates.',
    });
  });

  // --- Signed Webhooks (raw body passed from server.ts) ---
  router.post('/webhooks/woocommerce', (req, res) => {
    try {
      const rawBody = (req as Request & { rawBody?: Buffer }).rawBody || Buffer.from(JSON.stringify(req.body || {}));
      const result = processWooCommerceWebhook({
        rawBody,
        signature: req.headers['x-wc-webhook-signature'] as string | undefined,
        topic: req.headers['x-wc-webhook-topic'] as string | undefined,
        deliveryId: req.headers['x-wc-webhook-delivery-id'] as string | undefined,
        payload: (req.body || {}) as Record<string, unknown>,
      });
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.post('/webhooks/nomba', async (req, res) => {
    try {
      const rawBody = (req as Request & { rawBody?: Buffer }).rawBody || Buffer.from(JSON.stringify(req.body || {}));
      const result = await processNombaWebhook({
        rawBody,
        signature: (req.headers['x-nomba-signature'] || req.headers['nomba-signature']) as
          | string
          | undefined,
        payload: (req.body || {}) as Record<string, unknown>,
      });
      res.json(result);
    } catch (err) {
      sendError(res, err);
    }
  });

  router.get('/seo/robots', (_req, res) => {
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
        'Disallow: /admin',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  router.get('/seo/sitemap', async (_req, res) => {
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
      // ignore transient error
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

  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.', code: 'NOT_FOUND' });
  });

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const status = (err as { status?: number; statusCode?: number })?.status ||
      (err as { statusCode?: number })?.statusCode ||
      500;
    if (status === 400 || err instanceof SyntaxError) {
      res.status(400).json({ error: 'Invalid JSON request payload.', code: 'BAD_REQUEST' });
      return;
    }
    res.status(status).json({ error: 'An unexpected storefront error occurred.', code: 'SERVER_ERROR' });
  });

  return router;
}
