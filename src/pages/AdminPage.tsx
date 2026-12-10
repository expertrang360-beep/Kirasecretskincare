import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  Lock,
  LogOut,
  MessageSquare,
  Moon,
  Package,
  RefreshCw,
  Search,
  ShoppingBag,
  Star,
  Sun,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest, setInMemoryAdminToken } from '../lib/apiClient';
import { formatDateShort, formatMoney, formatOrderStatus } from '../lib/format';
import { applyPageSeo } from '../lib/seo';
import type {
  AdminAuthStatus,
  AdminCouponRecord,
  AdminOverviewMetrics,
  OrderRecord,
  Product,
  ProductReview,
} from '../types/commerce';

type AdminSection = 'overview' | 'orders' | 'products' | 'reviews' | 'coupons';

const NAV_ITEMS: Array<{ id: AdminSection; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: ShoppingBag },
  { id: 'products', label: 'Products', icon: Package },
  { id: 'reviews', label: 'Reviews', icon: MessageSquare },
  { id: 'coupons', label: 'Coupons', icon: Tag },
];

const ORDER_STATUSES = [
  'pending',
  'processing',
  'on-hold',
  'completed',
  'cancelled',
  'refunded',
] as const;

function getOrderStatusTone(status: string): string {
  const s = status.toLowerCase();
  if (s === 'completed') return 'text-[#15803D] dark:text-[#4ADE80]';
  if (s === 'processing') return 'text-[#7C5C3E] dark:text-[#C8A47E]';
  if (s === 'pending' || s === 'on-hold') return 'text-[#B45309] dark:text-[#FBBF24]';
  if (s === 'cancelled' || s === 'refunded' || s === 'failed') {
    return 'text-[#B91C1C] dark:text-[#F87171]';
  }
  return 'text-[#57534E] dark:text-[#B5ABA0]';
}

function getReviewStatusTone(status: string): string {
  if (status === 'approved') return 'text-[#15803D] dark:text-[#4ADE80]';
  if (status === 'hold') return 'text-[#B45309] dark:text-[#FBBF24]';
  return 'text-[#B91C1C] dark:text-[#F87171]';
}

interface ProductDraft {
  regular_price: string;
  sale_price: string;
  stock_status: 'instock' | 'outofstock' | 'onbackorder';
  stock_quantity: string;
  featured: boolean;
}

export function AdminPage() {
  const { theme, toggleTheme, showToast, navigate } = useStore();

  const [authStatus, setAuthStatus] = useState<AdminAuthStatus | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [section, setSection] = useState<AdminSection>('overview');
  const [clearingCache, setClearingCache] = useState(false);

  // Overview state
  const [overview, setOverview] = useState<AdminOverviewMetrics | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState<string | null>(null);

  // Orders state
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersTotal, setOrdersTotal] = useState(0);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('any');
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [inspectedOrder, setInspectedOrder] = useState<OrderRecord | null>(null);

  // Products state
  const [products, setProducts] = useState<Product[]>([]);
  const [productsTotal, setProductsTotal] = useState(0);
  const [productsLoading, setProductsLoading] = useState(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [productStockFilter, setProductStockFilter] = useState('all');
  const [productDrafts, setProductDrafts] = useState<Record<number, ProductDraft>>({});
  const [savingProductId, setSavingProductId] = useState<number | null>(null);

  // Reviews state
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [reviewStatusFilter, setReviewStatusFilter] = useState<'all' | 'hold' | 'approved' | 'spam'>('all');
  const [updatingReviewId, setUpdatingReviewId] = useState<number | null>(null);

  // Coupons state
  const [coupons, setCoupons] = useState<AdminCouponRecord[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [couponsError, setCouponsError] = useState<string | null>(null);
  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'fixed_cart' | 'fixed_product'>('percent');
  const [newCouponAmount, setNewCouponAmount] = useState('');
  const [newCouponLimit, setNewCouponLimit] = useState('');
  const [newCouponExpires, setNewCouponExpires] = useState('');
  const [newCouponDesc, setNewCouponDesc] = useState('');
  const [creatingCoupon, setCreatingCoupon] = useState(false);
  const [deletingCouponId, setDeletingCouponId] = useState<number | null>(null);

  useEffect(() => {
    applyPageSeo({
      title: 'Store Admin – Kira Secret Skincare',
      description: 'Authenticated WooCommerce store management console for Kira Secret Skincare.',
      canonicalPath: '/admin',
      noIndex: true,
    });
  }, []);

  const checkSession = useCallback(async () => {
    setAuthChecking(true);
    try {
      const status = await apiRequest<AdminAuthStatus>('/api/admin/session');
      setAuthStatus(status);
    } catch {
      setAuthStatus({ authenticated: false, needsSetup: false, source: 'unconfigured' });
    } finally {
      setAuthChecking(false);
    }
  }, []);

  useEffect(() => {
    checkSession();
  }, [checkSession]);

  const handleUnauthorized = useCallback((err: unknown): boolean => {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('session required') || msg.toLowerCase().includes('expired')) {
      setInMemoryAdminToken(null);
      setAuthStatus((prev) => ({
        authenticated: false,
        needsSetup: prev?.needsSetup ?? false,
        source: prev?.source ?? 'unconfigured',
      }));
      return true;
    }
    return false;
  }, []);

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setOverviewError(null);
    try {
      const res = await apiRequest<{ overview: AdminOverviewMetrics }>('/api/admin/overview');
      setOverview(res.overview);
    } catch (err) {
      if (!handleUnauthorized(err)) {
        setOverviewError(err instanceof Error ? err.message : 'Unable to load store overview.');
      }
    } finally {
      setOverviewLoading(false);
    }
  }, [handleUnauthorized]);

  const loadOrders = useCallback(async () => {
    setOrdersLoading(true);
    setOrdersError(null);
    try {
      const q = new URLSearchParams({ perPage: '25' });
      if (orderStatusFilter !== 'any') q.set('status', orderStatusFilter);
      if (orderSearch.trim()) q.set('search', orderSearch.trim());
      const res = await apiRequest<{ orders: OrderRecord[]; total: number }>(`/api/admin/orders?${q.toString()}`);
      setOrders(res.orders || []);
      setOrdersTotal(res.total || 0);
    } catch (err) {
      if (!handleUnauthorized(err)) {
        setOrdersError(err instanceof Error ? err.message : 'Unable to load orders.');
      }
    } finally {
      setOrdersLoading(false);
    }
  }, [orderSearch, orderStatusFilter, handleUnauthorized]);

  const loadProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const q = new URLSearchParams({ perPage: '25' });
      if (productStockFilter !== 'all') q.set('stockStatus', productStockFilter);
      if (productSearch.trim()) q.set('search', productSearch.trim());
      const res = await apiRequest<{ products: Product[]; total: number }>(`/api/admin/products?${q.toString()}`);
      const list = res.products || [];
      setProducts(list);
      setProductsTotal(res.total || 0);
      const nextDrafts: Record<number, ProductDraft> = {};
      for (const p of list) {
        nextDrafts[p.id] = {
          regular_price: p.regular_price || p.price || '',
          sale_price: p.sale_price || '',
          stock_status: p.stock_status,
          stock_quantity: p.stock_quantity !== null ? String(p.stock_quantity) : '',
          featured: p.featured,
        };
      }
      setProductDrafts(nextDrafts);
    } catch (err) {
      if (!handleUnauthorized(err)) {
        setProductsError(err instanceof Error ? err.message : 'Unable to load catalog products.');
      }
    } finally {
      setProductsLoading(false);
    }
  }, [productSearch, productStockFilter, handleUnauthorized]);

  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);
    setReviewsError(null);
    try {
      const res = await apiRequest<{ reviews: ProductReview[] }>(
        `/api/admin/reviews?status=${encodeURIComponent(reviewStatusFilter)}`
      );
      setReviews(res.reviews || []);
    } catch (err) {
      if (!handleUnauthorized(err)) {
        setReviewsError(err instanceof Error ? err.message : 'Unable to load reviews.');
      }
    } finally {
      setReviewsLoading(false);
    }
  }, [reviewStatusFilter, handleUnauthorized]);

  const loadCoupons = useCallback(async () => {
    setCouponsLoading(true);
    setCouponsError(null);
    try {
      const res = await apiRequest<{ coupons: AdminCouponRecord[] }>('/api/admin/coupons');
      setCoupons(res.coupons || []);
    } catch (err) {
      if (!handleUnauthorized(err)) {
        setCouponsError(err instanceof Error ? err.message : 'Unable to load coupons.');
      }
    } finally {
      setCouponsLoading(false);
    }
  }, [handleUnauthorized]);

  useEffect(() => {
    if (!authStatus?.authenticated) return;
    if (section === 'overview') loadOverview();
    if (section === 'orders') loadOrders();
    if (section === 'products') loadProducts();
    if (section === 'reviews') loadReviews();
    if (section === 'coupons') loadCoupons();
  }, [authStatus?.authenticated, section, loadOverview, loadOrders, loadProducts, loadReviews, loadCoupons]);

  const handleClaimOrLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (authStatus?.needsSetup) {
      if (passcodeInput.trim().length < 8) {
        setAuthError('Passcode must be at least 8 characters.');
        return;
      }
      if (passcodeInput !== confirmPasscode) {
        setAuthError('Passcodes do not match.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = authStatus?.needsSetup ? '/api/admin/claim' : '/api/admin/login';
      const res = await apiRequest<AdminAuthStatus & { sessionToken: string }>(endpoint, {
        method: 'POST',
        body: { passcode: passcodeInput.trim() },
      });
      setInMemoryAdminToken(res.sessionToken);
      setPasscodeInput('');
      setConfirmPasscode('');
      setAuthStatus({ authenticated: true, needsSetup: false, source: res.source });
      showToast(authStatus?.needsSetup ? 'Admin passcode initialized' : 'Signed in to Store Admin');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await apiRequest('/api/admin/logout', { method: 'POST' }).catch(() => null);
    setInMemoryAdminToken(null);
    await checkSession();
    showToast('Signed out of Store Admin');
  };

  const handleClearCache = async () => {
    setClearingCache(true);
    try {
      await apiRequest('/api/admin/cache/clear', { method: 'POST' });
      showToast('Storefront catalog cache cleared');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to clear cache');
    } finally {
      setClearingCache(false);
    }
  };

  const handleOrderStatusChange = async (orderId: number, nextStatus: string) => {
    setUpdatingOrderId(orderId);
    try {
      const res = await apiRequest<{ order: OrderRecord }>(`/api/admin/orders/${orderId}`, {
        method: 'PUT',
        body: { status: nextStatus },
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setOverview((prev) =>
        prev
          ? { ...prev, recentOrders: prev.recentOrders.map((o) => (o.id === orderId ? res.order : o)) }
          : prev
      );
      if (inspectedOrder?.id === orderId) setInspectedOrder(res.order);
      showToast(`Order #${res.order.number} updated to ${formatOrderStatus(res.order.status)}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update order status');
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleSaveProduct = async (productId: number) => {
    const draft = productDrafts[productId];
    if (!draft) return;
    setSavingProductId(productId);
    try {
      const payload: Record<string, unknown> = {
        regular_price: draft.regular_price.trim(),
        sale_price: draft.sale_price.trim(),
        stock_status: draft.stock_status,
        featured: draft.featured,
      };
      if (draft.stock_quantity.trim() !== '') {
        payload.stock_quantity = Number(draft.stock_quantity);
      } else {
        payload.stock_quantity = null;
      }

      const res = await apiRequest<{ product: Product }>(`/api/admin/products/${productId}`, {
        method: 'PUT',
        body: payload,
      });
      setProducts((prev) => prev.map((p) => (p.id === productId ? res.product : p)));
      setProductDrafts((prev) => ({
        ...prev,
        [productId]: {
          regular_price: res.product.regular_price || res.product.price || '',
          sale_price: res.product.sale_price || '',
          stock_status: res.product.stock_status,
          stock_quantity: res.product.stock_quantity !== null ? String(res.product.stock_quantity) : '',
          featured: res.product.featured,
        },
      }));
      showToast(`${res.product.name} updated`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save product updates');
    } finally {
      setSavingProductId(null);
    }
  };

  const handleReviewStatusChange = async (reviewId: number, status: 'approved' | 'hold' | 'spam' | 'trash') => {
    setUpdatingReviewId(reviewId);
    try {
      const res = await apiRequest<{ review: ProductReview }>(`/api/admin/reviews/${reviewId}`, {
        method: 'PUT',
        body: { status },
      });
      if (reviewStatusFilter !== 'all' && reviewStatusFilter !== status) {
        setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      } else if (status === 'trash') {
        setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      } else {
        setReviews((prev) => prev.map((r) => (r.id === reviewId ? res.review : r)));
      }
      showToast(`Review marked ${status}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update review');
    } finally {
      setUpdatingReviewId(null);
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingCoupon(true);
    try {
      const res = await apiRequest<{ coupon: AdminCouponRecord }>('/api/admin/coupons', {
        method: 'POST',
        body: {
          code: newCouponCode,
          discount_type: newCouponType,
          amount: newCouponAmount,
          description: newCouponDesc,
          usage_limit: newCouponLimit ? Number(newCouponLimit) : null,
          date_expires: newCouponExpires ? newCouponExpires : null,
        },
      });
      setCoupons((prev) => [res.coupon, ...prev]);
      setNewCouponCode('');
      setNewCouponAmount('');
      setNewCouponLimit('');
      setNewCouponExpires('');
      setNewCouponDesc('');
      showToast(`Coupon ${res.coupon.code} created`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create coupon');
    } finally {
      setCreatingCoupon(false);
    }
  };

  const handleDeleteCoupon = async (coupon: AdminCouponRecord) => {
    setDeletingCouponId(coupon.id);
    try {
      await apiRequest(`/api/admin/coupons/${coupon.id}`, { method: 'DELETE' });
      setCoupons((prev) => prev.filter((c) => c.id !== coupon.id));
      showToast(`Coupon ${coupon.code} deleted`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete coupon');
    } finally {
      setDeletingCouponId(null);
    }
  };

  if (authChecking) {
    return (
      <div className="max-w-lg mx-auto px-4 py-20 text-center">
        <p className="text-sm text-[#57534E] dark:text-[#B5ABA0]">Checking Store Admin session...</p>
      </div>
    );
  }

  if (!authStatus?.authenticated) {
    const isSetup = Boolean(authStatus?.needsSetup);
    return (
      <div className="max-w-md mx-auto px-4 py-16">
        <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-8 space-y-6">
          <div>
            <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.16em] text-[#7C5C3E] dark:text-[#C8A47E]">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Store Administration</span>
            </div>
            <h1 className="mt-2 font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9]">
              {isSetup ? 'Initialize Store Admin' : 'Admin Sign In'}
            </h1>
            <p className="mt-2 text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
              {isSetup
                ? 'Set an administrator passcode (minimum 8 characters) to manage WooCommerce orders, inventory, reviews, and coupons.'
                : 'Enter your Store Admin passcode to access orders, catalog inventory, reviews, and coupons.'}
            </p>
          </div>

          {isSetup && (
            <div className="bg-[#F3EFE9] dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded-lg p-3.5 text-xs text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
              For persistent production deployments, also set <code className="font-mono text-[#1C1917] dark:text-[#F3EFE9]">ADMIN_PASSCODE</code> in Settings → Secrets so admin credentials survive server restarts.
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs p-3.5 rounded-md"
            >
              {authError}
            </div>
          )}

          <form onSubmit={handleClaimOrLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                {isSetup ? 'Create Passcode (min 8 chars)' : 'Admin Passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={isSetup ? 8 : 1}
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter passcode"
                className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
              />
            </div>

            {isSetup && (
              <div>
                <label htmlFor="admin-passcode-confirm" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                  Confirm Passcode
                </label>
                <input
                  id="admin-passcode-confirm"
                  type="password"
                  required
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmPasscode}
                  onChange={(e) => setConfirmPasscode(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Lock className="w-4 h-4" />
              <span>{authSubmitting ? 'Verifying...' : isSetup ? 'Initialize & Sign In' : 'Sign In'}</span>
            </button>
          </form>
        </div>
      </div>
    );
  }

  const activeNav = NAV_ITEMS.find((item) => item.id === section)!;

  return (
    <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Navigation Rail */}
        <aside className="lg:col-span-3 xl:col-span-2 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-3 lg:sticky lg:top-24">
          <div className="px-3 py-2 border-b border-[#E6DFD5] dark:border-[#302923] mb-2">
            <p className="text-[11px] uppercase tracking-[0.16em] text-[#7C5C3E] dark:text-[#C8A47E] font-medium">
              Store Admin
            </p>
            <p className="font-display text-lg text-[#1C1917] dark:text-[#F3EFE9]">Kira Secret</p>
          </div>

          <nav aria-label="Admin sections" className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917]'
                      : 'text-[#57534E] dark:text-[#B5ABA0] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-3 pt-3 border-t border-[#E6DFD5] dark:border-[#302923] hidden lg:block space-y-1">
            <button
              type="button"
              onClick={() => navigate('/integration-setup')}
              className="w-full flex items-center justify-between px-3 py-2 rounded-md text-xs text-[#57534E] dark:text-[#B5ABA0] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B]"
            >
              <span>Integration Health</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="lg:col-span-9 xl:col-span-10 space-y-6">
          {/* Contextual Header */}
          <header className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl px-5 py-4 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs text-[#57534E] dark:text-[#B5ABA0]">
                Store Admin / <span className="text-[#1C1917] dark:text-[#F3EFE9] font-medium">{activeNav.label}</span>
              </p>
              <h1 className="font-display text-2xl sm:text-3xl text-[#1C1917] dark:text-[#F3EFE9]">
                {activeNav.label}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                className="p-2 border border-[#E6DFD5] dark:border-[#302923] rounded-md text-[#1C1917] dark:text-[#F3EFE9] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B]"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                disabled={clearingCache}
                onClick={handleClearCache}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#E6DFD5] dark:border-[#302923] rounded-md text-xs font-medium text-[#1C1917] dark:text-[#F3EFE9] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${clearingCache ? 'animate-spin' : ''}`} />
                <span>Clear Cache</span>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] rounded-md text-xs font-medium hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5]"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </header>

          {/* SECTION 1: OVERVIEW */}
          {section === 'overview' && (
            <div className="space-y-6">
              {overviewError && (
                <div role="alert" className="bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs p-4 rounded-lg">
                  {overviewError}
                </div>
              )}

              {overview?.warnings && overview.warnings.length > 0 && (
                <div className="bg-[#F3EFE9] dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded-lg p-4 flex items-start gap-3 text-xs text-[#1C1917] dark:text-[#F3EFE9]">
                  <AlertTriangle className="w-4 h-4 text-[#7C5C3E] dark:text-[#C8A47E] shrink-0 mt-0.5" />
                  <ul className="space-y-1">
                    {overview.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {overviewLoading && !overview ? (
                <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
                  {Array.from({ length: 6 }).map((_, idx) => (
                    <div key={idx} className="h-24 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl" />
                  ))}
                </div>
              ) : overview ? (
                <>
                  <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5">
                      <p className="text-xs text-[#57534E] dark:text-[#B5ABA0]">Recent Revenue Sample</p>
                      <p className="mt-1.5 text-2xl font-semibold text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">
                        {formatMoney(overview.revenueSampleTotal, overview.currencySymbol, overview.currencyCode)}
                      </p>
                      <p className="mt-1 text-[11px] text-[#57534E] dark:text-[#B5ABA0]">
                        Last {overview.recentOrders.length} active orders
                      </p>
                    </div>

                    <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5">
                      <p className="text-xs text-[#57534E] dark:text-[#B5ABA0]">Total Orders</p>
                      <p className="mt-1.5 text-2xl font-semibold text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">
                        {overview.recentOrdersCount}
                      </p>
                      <p className="mt-1 text-[11px] text-[#57534E] dark:text-[#B5ABA0] tabular-nums">
                        {overview.pendingOrdersCount} pending · {overview.processingOrdersCount} processing
                      </p>
                    </div>

                    <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5">
                      <p className="text-xs text-[#57534E] dark:text-[#B5ABA0]">Completed Fulfillment</p>
                      <p className="mt-1.5 text-2xl font-semibold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                        {overview.completedOrdersCount}
                      </p>
                      <p className="mt-1 text-[11px] text-[#57534E] dark:text-[#B5ABA0]">
                        In recent batch
                      </p>
                    </div>

                    <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5">
                      <p className="text-xs text-[#57534E] dark:text-[#B5ABA0]">Published Products</p>
                      <p className="mt-1.5 text-2xl font-semibold text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">
                        {overview.catalogProductCount}
                      </p>
                      <p className="mt-1 text-[11px] text-[#57534E] dark:text-[#B5ABA0] tabular-nums">
                        {overview.outOfStockCount} out of stock
                      </p>
                    </div>

                    <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5">
                      <p className="text-xs text-[#57534E] dark:text-[#B5ABA0]">Pending Reviews</p>
                      <p className="mt-1.5 text-2xl font-semibold text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">
                        {overview.pendingReviewsCount}
                      </p>
                      <button
                        type="button"
                        onClick={() => setSection('reviews')}
                        className="mt-1 text-[11px] underline text-[#7C5C3E] dark:text-[#C8A47E]"
                      >
                        Moderate Queue
                      </button>
                    </div>

                    <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5">
                      <p className="text-xs text-[#57534E] dark:text-[#B5ABA0]">Active Coupons</p>
                      <p className="mt-1.5 text-2xl font-semibold text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">
                        {overview.activeCouponsCount}
                      </p>
                      <button
                        type="button"
                        onClick={() => setSection('coupons')}
                        className="mt-1 text-[11px] underline text-[#7C5C3E] dark:text-[#C8A47E]"
                      >
                        Manage Discounts
                      </button>
                    </div>
                  </div>

                  {/* Recent Orders Quick Table */}
                  <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-[#E6DFD5] dark:border-[#302923] flex items-center justify-between gap-4">
                      <h2 className="font-display text-xl text-[#1C1917] dark:text-[#F3EFE9]">Recent Orders</h2>
                      <button
                        type="button"
                        onClick={() => setSection('orders')}
                        className="text-xs underline text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
                      >
                        Manage All Orders
                      </button>
                    </div>

                    {overview.recentOrders.length === 0 ? (
                      <div className="p-10 text-center space-y-3">
                        <p className="text-sm text-[#57534E] dark:text-[#B5ABA0]">No recent orders found.</p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs text-[#1C1917] dark:text-[#F3EFE9]">
                          <thead className="border-b border-[#E6DFD5] dark:border-[#302923] text-[#57534E] dark:text-[#B5ABA0] uppercase">
                            <tr>
                              <th className="py-3 px-5">Order</th>
                              <th className="py-3 px-5">Customer</th>
                              <th className="py-3 px-5">Date</th>
                              <th className="py-3 px-5">Status</th>
                              <th className="py-3 px-5 text-right">Total</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E6DFD5] dark:divide-[#302923]">
                            {overview.recentOrders.map((order) => (
                              <tr key={order.id} className="hover:bg-[#FAF8F5] dark:hover:bg-[#241F1B]">
                                <td className="py-3.5 px-5 font-mono font-medium tabular-nums">
                                  #{order.number}
                                </td>
                                <td className="py-3.5 px-5">
                                  {order.billing.first_name} {order.billing.last_name}
                                </td>
                                <td className="py-3.5 px-5 text-[#57534E] dark:text-[#B5ABA0] tabular-nums">
                                  {formatDateShort(order.date_created)}
                                </td>
                                <td className={`py-3.5 px-5 font-medium ${getOrderStatusTone(order.status)}`}>
                                  {formatOrderStatus(order.status)}
                                </td>
                                <td className="py-3.5 px-5 text-right font-medium tabular-nums">
                                  {formatMoney(order.total, order.currency_symbol, order.currency)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </>
              ) : null}
            </div>
          )}

          {/* SECTION 2: ORDERS */}
          {section === 'orders' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    loadOrders();
                  }}
                  className="flex flex-1 min-w-[220px] items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B5ABA0] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search by order # or customer..."
                      className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md pl-9 pr-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md"
                  >
                    Search
                  </button>
                </form>

                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter order status"
                    value={orderStatusFilter}
                    onChange={(e) => setOrderStatusFilter(e.target.value)}
                    className="bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-xs"
                  >
                    <option value="any">All Statuses</option>
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {formatOrderStatus(st)}
                      </option>
                    ))}
                  </select>

                  <span className="text-xs text-[#57534E] dark:text-[#B5ABA0] tabular-nums">
                    {ordersTotal} total
                  </span>
                </div>
              </div>

              {ordersError && (
                <div role="alert" className="bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs p-4 rounded-lg">
                  {ordersError}
                </div>
              )}

              <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl overflow-hidden">
                {ordersLoading ? (
                  <div className="p-10 text-center text-xs text-[#57534E] dark:text-[#B5ABA0]">
                    Loading live WooCommerce orders...
                  </div>
                ) : orders.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-[#1C1917] dark:text-[#F3EFE9]">No orders matched</p>
                    <button
                      type="button"
                      onClick={() => {
                        setOrderSearch('');
                        setOrderStatusFilter('any');
                      }}
                      className="text-xs underline text-[#7C5C3E] dark:text-[#C8A47E]"
                    >
                      Reset filters
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-[#1C1917] dark:text-[#F3EFE9]">
                      <thead className="border-b border-[#E6DFD5] dark:border-[#302923] text-[#57534E] dark:text-[#B5ABA0] uppercase">
                        <tr>
                          <th className="py-3 px-4">Order</th>
                          <th className="py-3 px-4">Customer</th>
                          <th className="py-3 px-4">Date</th>
                          <th className="py-3 px-4">Total</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4 text-right">Details</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6DFD5] dark:divide-[#302923]">
                        {orders.map((order) => (
                          <tr key={order.id} className="hover:bg-[#FAF8F5] dark:hover:bg-[#241F1B]">
                            <td className="py-3.5 px-4 font-mono font-medium tabular-nums">
                              #{order.number}
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-medium">
                                {order.billing.first_name} {order.billing.last_name}
                              </p>
                              <p className="text-[11px] text-[#57534E] dark:text-[#B5ABA0]">
                                {order.billing.email}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-[#57534E] dark:text-[#B5ABA0] tabular-nums whitespace-nowrap">
                              {formatDateShort(order.date_created)}
                            </td>
                            <td className="py-3.5 px-4 font-medium tabular-nums whitespace-nowrap">
                              {formatMoney(order.total, order.currency_symbol, order.currency)}
                            </td>
                            <td className="py-3.5 px-4">
                              <select
                                aria-label={`Order ${order.number} status`}
                                value={order.status}
                                disabled={updatingOrderId === order.id}
                                onChange={(e) => handleOrderStatusChange(order.id, e.target.value)}
                                className={`bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded px-2.5 py-1.5 text-xs font-medium ${getOrderStatusTone(
                                  order.status
                                )}`}
                              >
                                {ORDER_STATUSES.map((st) => (
                                  <option key={st} value={st}>
                                    {formatOrderStatus(st)}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => setInspectedOrder(order)}
                                className="text-xs underline text-[#1C1917] dark:text-[#F3EFE9] hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                              >
                                Inspect
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {inspectedOrder && (
                <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 space-y-4">
                  <div className="flex items-start justify-between gap-4 border-b border-[#E6DFD5] dark:border-[#302923] pb-4">
                    <div>
                      <p className="text-xs uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0]">
                        Order Breakdown
                      </p>
                      <h3 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">
                        Order #{inspectedOrder.number}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectedOrder(null)}
                      aria-label="Close order inspector"
                      className="p-1.5 text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                    <div className="space-y-1 text-[#57534E] dark:text-[#B5ABA0]">
                      <p className="font-semibold uppercase tracking-wider text-[#1C1917] dark:text-[#F3EFE9] mb-1">
                        Customer &amp; Delivery
                      </p>
                      <p className="text-[#1C1917] dark:text-[#F3EFE9] font-medium">
                        {inspectedOrder.billing.first_name} {inspectedOrder.billing.last_name}
                      </p>
                      <p>{inspectedOrder.billing.email}</p>
                      {inspectedOrder.billing.phone && <p>{inspectedOrder.billing.phone}</p>}
                      <p>
                        {inspectedOrder.shipping.address_1}, {inspectedOrder.shipping.city},{' '}
                        {inspectedOrder.shipping.state}
                      </p>
                      {inspectedOrder.payment_method_title && (
                        <p className="pt-1">Payment: {inspectedOrder.payment_method_title}</p>
                      )}
                    </div>

                    <div className="space-y-2">
                      <p className="font-semibold uppercase tracking-wider text-[#1C1917] dark:text-[#F3EFE9]">
                        Line Items
                      </p>
                      <ul className="divide-y divide-[#E6DFD5] dark:divide-[#302923]">
                        {inspectedOrder.line_items.map((item) => (
                          <li key={item.id} className="py-1.5 flex justify-between gap-3">
                            <span>
                              {item.name} × {item.quantity}
                            </span>
                            <span className="tabular-nums font-medium">
                              {formatMoney(
                                item.total,
                                inspectedOrder.currency_symbol,
                                inspectedOrder.currency
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* SECTION 3: PRODUCTS */}
          {section === 'products' && (
            <div className="space-y-5">
              <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    loadProducts();
                  }}
                  className="flex flex-1 min-w-[220px] items-center gap-2"
                >
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 text-[#57534E] dark:text-[#B5ABA0] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={productSearch}
                      onChange={(e) => setProductSearch(e.target.value)}
                      placeholder="Search product name or SKU..."
                      className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md pl-9 pr-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md"
                  >
                    Search
                  </button>
                </form>

                <div className="flex items-center gap-2">
                  <select
                    aria-label="Filter stock status"
                    value={productStockFilter}
                    onChange={(e) => setProductStockFilter(e.target.value)}
                    className="bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-xs"
                  >
                    <option value="all">All Stock States</option>
                    <option value="instock">In Stock</option>
                    <option value="outofstock">Out of Stock</option>
                    <option value="onbackorder">On Backorder</option>
                  </select>
                  <span className="text-xs text-[#57534E] dark:text-[#B5ABA0] tabular-nums">
                    {productsTotal} items
                  </span>
                </div>
              </div>

              {productsError && (
                <div role="alert" className="bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs p-4 rounded-lg">
                  {productsError}
                </div>
              )}

              <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl overflow-hidden">
                {productsLoading ? (
                  <div className="p-10 text-center text-xs text-[#57534E] dark:text-[#B5ABA0]">
                    Loading live WooCommerce products...
                  </div>
                ) : products.length === 0 ? (
                  <div className="p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-[#1C1917] dark:text-[#F3EFE9]">No products matched</p>
                    <button
                      type="button"
                      onClick={() => {
                        setProductSearch('');
                        setProductStockFilter('all');
                      }}
                      className="text-xs underline text-[#7C5C3E] dark:text-[#C8A47E]"
                    >
                      Reset filters
                    </button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-[#1C1917] dark:text-[#F3EFE9]">
                      <thead className="border-b border-[#E6DFD5] dark:border-[#302923] text-[#57534E] dark:text-[#B5ABA0] uppercase">
                        <tr>
                          <th className="py-3 px-4">Product</th>
                          <th className="py-3 px-3">Regular Price</th>
                          <th className="py-3 px-3">Sale Price</th>
                          <th className="py-3 px-3">Stock Status</th>
                          <th className="py-3 px-3">Qty</th>
                          <th className="py-3 px-3 text-center">Featured</th>
                          <th className="py-3 px-4 text-right">Save</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6DFD5] dark:divide-[#302923]">
                        {products.map((product) => {
                          const draft = productDrafts[product.id];
                          if (!draft) return null;
                          return (
                            <tr key={product.id}>
                              <td className="py-3 px-4 min-w-[200px]">
                                <p className="font-medium line-clamp-1">{product.name}</p>
                                <p className="text-[11px] text-[#57534E] dark:text-[#B5ABA0] font-mono tabular-nums">
                                  #{product.id} {product.sku ? `· ${product.sku}` : ''}
                                </p>
                              </td>
                              <td className="py-3 px-3">
                                <input
                                  type="text"
                                  aria-label={`${product.name} regular price`}
                                  value={draft.regular_price}
                                  onChange={(e) =>
                                    setProductDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: { ...prev[product.id], regular_price: e.target.value },
                                    }))
                                  }
                                  className="w-24 bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded px-2 py-1.5 text-xs tabular-nums"
                                />
                              </td>
                              <td className="py-3 px-3">
                                <input
                                  type="text"
                                  aria-label={`${product.name} sale price`}
                                  value={draft.sale_price}
                                  placeholder="—"
                                  onChange={(e) =>
                                    setProductDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: { ...prev[product.id], sale_price: e.target.value },
                                    }))
                                  }
                                  className="w-24 bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded px-2 py-1.5 text-xs tabular-nums"
                                />
                              </td>
                              <td className="py-3 px-3">
                                <select
                                  aria-label={`${product.name} stock status`}
                                  value={draft.stock_status}
                                  onChange={(e) =>
                                    setProductDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: {
                                        ...prev[product.id],
                                        stock_status: e.target.value as ProductDraft['stock_status'],
                                      },
                                    }))
                                  }
                                  className="bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded px-2 py-1.5 text-xs"
                                >
                                  <option value="instock">In Stock</option>
                                  <option value="outofstock">Out of Stock</option>
                                  <option value="onbackorder">Backorder</option>
                                </select>
                              </td>
                              <td className="py-3 px-3">
                                <input
                                  type="number"
                                  min={0}
                                  aria-label={`${product.name} stock quantity`}
                                  value={draft.stock_quantity}
                                  placeholder="∞"
                                  onChange={(e) =>
                                    setProductDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: { ...prev[product.id], stock_quantity: e.target.value },
                                    }))
                                  }
                                  className="w-16 bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded px-2 py-1.5 text-xs tabular-nums"
                                />
                              </td>
                              <td className="py-3 px-3 text-center">
                                <input
                                  type="checkbox"
                                  aria-label={`${product.name} featured`}
                                  checked={draft.featured}
                                  onChange={(e) =>
                                    setProductDrafts((prev) => ({
                                      ...prev,
                                      [product.id]: { ...prev[product.id], featured: e.target.checked },
                                    }))
                                  }
                                  className="accent-[#1C1917] dark:accent-[#C8A47E]"
                                />
                              </td>
                              <td className="py-3 px-4 text-right">
                                <button
                                  type="button"
                                  disabled={savingProductId === product.id}
                                  onClick={() => handleSaveProduct(product.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] rounded text-xs font-medium hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] disabled:opacity-50"
                                >
                                  <Check className="w-3 h-3" />
                                  <span>{savingProductId === product.id ? 'Saving' : 'Save'}</span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SECTION 4: REVIEWS */}
          {section === 'reviews' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                {(['all', 'hold', 'approved', 'spam'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setReviewStatusFilter(status)}
                    className={`px-4 py-2 rounded-md text-xs font-medium capitalize border transition-colors ${
                      reviewStatusFilter === status
                        ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917] dark:bg-[#FAF8F5] dark:text-[#1C1917] dark:border-[#FAF8F5]'
                        : 'bg-white dark:bg-[#1E1A17] text-[#57534E] dark:text-[#B5ABA0] border-[#E6DFD5] dark:border-[#302923] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]'
                    }`}
                  >
                    {status === 'hold' ? 'Pending Hold' : status}
                  </button>
                ))}
              </div>

              {reviewsError && (
                <div role="alert" className="bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs p-4 rounded-lg">
                  {reviewsError}
                </div>
              )}

              <div className="space-y-3">
                {reviewsLoading ? (
                  <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-10 text-center text-xs text-[#57534E] dark:text-[#B5ABA0]">
                    Loading customer reviews...
                  </div>
                ) : reviews.length === 0 ? (
                  <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-10 text-center space-y-2">
                    <p className="text-sm font-medium text-[#1C1917] dark:text-[#F3EFE9]">
                      No reviews in this queue
                    </p>
                    <p className="text-xs text-[#57534E] dark:text-[#B5ABA0]">
                      Customer product reviews submitted on product pages appear here for moderation.
                    </p>
                  </div>
                ) : (
                  reviews.map((rev) => (
                    <article
                      key={rev.id}
                      className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-3 text-xs">
                          <span className="flex items-center gap-0.5 text-[#7C5C3E] dark:text-[#C8A47E]">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                className="w-3.5 h-3.5"
                                fill={i < rev.rating ? 'currentColor' : 'none'}
                              />
                            ))}
                          </span>
                          <span className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">{rev.reviewer}</span>
                          <span className={`uppercase tracking-wider text-[11px] font-medium ${getReviewStatusTone(rev.status)}`}>
                            {rev.status}
                          </span>
                          <span className="text-[#57534E] dark:text-[#B5ABA0] tabular-nums">
                            {formatDateShort(rev.date_created)}
                          </span>
                        </div>
                        {rev.product_name && (
                          <p className="text-xs font-medium text-[#7C5C3E] dark:text-[#C8A47E]">
                            {rev.product_name}
                          </p>
                        )}
                        <p className="text-sm text-[#1C1917] dark:text-[#F3EFE9] leading-relaxed">
                          {rev.review}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {rev.status !== 'approved' && (
                          <button
                            type="button"
                            disabled={updatingReviewId === rev.id}
                            onClick={() => handleReviewStatusChange(rev.id, 'approved')}
                            className="px-3 py-1.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded"
                          >
                            Approve
                          </button>
                        )}
                        {rev.status !== 'hold' && (
                          <button
                            type="button"
                            disabled={updatingReviewId === rev.id}
                            onClick={() => handleReviewStatusChange(rev.id, 'hold')}
                            className="px-3 py-1.5 border border-[#E6DFD5] dark:border-[#302923] text-xs rounded text-[#1C1917] dark:text-[#F3EFE9]"
                          >
                            Hold
                          </button>
                        )}
                        {rev.status !== 'spam' && (
                          <button
                            type="button"
                            disabled={updatingReviewId === rev.id}
                            onClick={() => handleReviewStatusChange(rev.id, 'spam')}
                            className="px-3 py-1.5 border border-[#E6DFD5] dark:border-[#302923] text-xs rounded text-[#57534E] dark:text-[#B5ABA0]"
                          >
                            Spam
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={updatingReviewId === rev.id}
                          onClick={() => handleReviewStatusChange(rev.id, 'trash')}
                          aria-label="Trash review"
                          className="p-1.5 border border-[#E6DFD5] dark:border-[#302923] text-[#B91C1C] dark:text-[#F87171] rounded"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          )}

          {/* SECTION 5: COUPONS */}
          {section === 'coupons' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleCreateCoupon}
                className="lg:col-span-4 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5 space-y-4"
              >
                <h2 className="font-display text-xl text-[#1C1917] dark:text-[#F3EFE9]">Create Coupon</h2>

                <div>
                  <label htmlFor="coupon-code" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                    Coupon Code *
                  </label>
                  <input
                    id="coupon-code"
                    type="text"
                    required
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                    placeholder="GLOW15"
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-xs font-mono uppercase"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="coupon-type" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                      Discount Type
                    </label>
                    <select
                      id="coupon-type"
                      value={newCouponType}
                      onChange={(e) => setNewCouponType(e.target.value as AdminCouponRecord['discount_type'])}
                      className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-2.5 py-2 text-xs"
                    >
                      <option value="percent">% Off Cart</option>
                      <option value="fixed_cart">Fixed Cart</option>
                      <option value="fixed_product">Fixed Item</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="coupon-amount" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                      Amount *
                    </label>
                    <input
                      id="coupon-amount"
                      type="text"
                      required
                      value={newCouponAmount}
                      onChange={(e) => setNewCouponAmount(e.target.value)}
                      placeholder="15"
                      className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="coupon-limit" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                      Usage Limit
                    </label>
                    <input
                      id="coupon-limit"
                      type="number"
                      min={1}
                      value={newCouponLimit}
                      onChange={(e) => setNewCouponLimit(e.target.value)}
                      placeholder="Unlimited"
                      className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-xs tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="coupon-expires" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                      Expiry Date
                    </label>
                    <input
                      id="coupon-expires"
                      type="date"
                      value={newCouponExpires}
                      onChange={(e) => setNewCouponExpires(e.target.value)}
                      className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-2.5 py-2 text-xs tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="coupon-desc" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                    Description
                  </label>
                  <input
                    id="coupon-desc"
                    type="text"
                    value={newCouponDesc}
                    onChange={(e) => setNewCouponDesc(e.target.value)}
                    placeholder="Seasonal skincare promotion"
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-xs"
                  />
                </div>

                <button
                  type="submit"
                  disabled={creatingCoupon}
                  className="w-full py-2.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] disabled:opacity-60"
                >
                  {creatingCoupon ? 'Creating...' : 'Create Coupon'}
                </button>
              </form>

              <div className="lg:col-span-8 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl overflow-hidden">
                {couponsError && (
                  <div role="alert" className="m-4 bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs p-3.5 rounded-lg">
                    {couponsError}
                  </div>
                )}

                {couponsLoading ? (
                  <div className="p-10 text-center text-xs text-[#57534E] dark:text-[#B5ABA0]">
                    Loading coupons...
                  </div>
                ) : coupons.length === 0 ? (
                  <div className="p-10 text-center text-xs text-[#57534E] dark:text-[#B5ABA0]">
                    No coupons created yet. Use the form to add a discount code.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs text-[#1C1917] dark:text-[#F3EFE9]">
                      <thead className="border-b border-[#E6DFD5] dark:border-[#302923] text-[#57534E] dark:text-[#B5ABA0] uppercase">
                        <tr>
                          <th className="py-3 px-4">Code</th>
                          <th className="py-3 px-4">Discount</th>
                          <th className="py-3 px-4">Usage</th>
                          <th className="py-3 px-4">Expires</th>
                          <th className="py-3 px-4 text-right">Remove</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6DFD5] dark:divide-[#302923]">
                        {coupons.map((c) => (
                          <tr key={c.id}>
                            <td className="py-3.5 px-4">
                              <p className="font-mono font-semibold">{c.code}</p>
                              {c.description && (
                                <p className="text-[11px] text-[#57534E] dark:text-[#B5ABA0]">
                                  {c.description}
                                </p>
                              )}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums">
                              {c.discount_type === 'percent' ? `${c.amount}%` : formatMoney(c.amount)}
                            </td>
                            <td className="py-3.5 px-4 tabular-nums">
                              {c.usage_count}
                              {c.usage_limit ? ` / ${c.usage_limit}` : ''}
                            </td>
                            <td className="py-3.5 px-4 text-[#57534E] dark:text-[#B5ABA0] tabular-nums">
                              {c.date_expires ? formatDateShort(c.date_expires) : 'No expiry'}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                disabled={deletingCouponId === c.id}
                                onClick={() => handleDeleteCoupon(c)}
                                aria-label={`Delete coupon ${c.code}`}
                                className="p-1.5 text-[#B91C1C] dark:text-[#F87171] hover:opacity-80 disabled:opacity-40"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
