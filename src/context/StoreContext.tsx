import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setInMemoryCartToken, setInMemorySessionToken } from '../lib/apiClient';
import { convertAndFormatMoney, SUPPORTED_CURRENCIES } from '../lib/format';
import type {
  CartState,
  CurrencyMeta,
  CurrencyRatesPayload,
  CustomerAddress,
  CustomerProfile,
  IntegrationHealthStatus,
  ProductCategory,
  SupportedCurrency,
} from '../types/commerce';

const GUEST_WISHLIST_KEY = 'kira_guest_wishlist_ids';
const THEME_STORAGE_KEY = 'kira_theme';
const CURRENCY_STORAGE_KEY = 'kira_currency';

export type ThemeMode = 'light' | 'dark';

const EMPTY_CART: CartState = {
  items: [],
  item_count: 0,
  coupons: [],
  shipping_rates: [],
  selected_shipping_rate: null,
  currency: { code: 'NGN', symbol: '₦', minor_unit: 0 },
  totals: {
    subtotal: '0',
    discount_total: '0',
    shipping_total: '0',
    tax_total: '0',
    total: '0',
  },
  source: 'woocommerce-store-api',
};

interface StoreContextValue {
  cart: CartState;
  cartLoading: boolean;
  cartDrawerOpen: boolean;
  setCartDrawerOpen: (open: boolean) => void;
  customer: CustomerProfile | null;
  authLoading: boolean;
  categories: ProductCategory[];
  categoriesLoading: boolean;
  wishlistIds: number[];
  compareIds: number[];
  health: IntegrationHealthStatus | null;
  toastMessage: string | null;
  showToast: (msg: string) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  currency: SupportedCurrency;
  setCurrency: (c: SupportedCurrency) => void;
  rates: Record<SupportedCurrency, number>;
  currencies: Record<SupportedCurrency, CurrencyMeta>;
  formatPrice: (
    amountInNgn: string | number | undefined | null,
    overrideCurrency?: SupportedCurrency
  ) => string;
  navigate: (to: string) => void;
  currentPath: string;
  refreshCart: () => Promise<void>;
  addToCart: (productId: number, quantity?: number, variationId?: number) => Promise<void>;
  updateCartQuantity: (key: string, quantity: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  removeCoupon: (code: string) => Promise<void>;
  selectShippingRate: (rateId: string) => Promise<void>;
  updateCartShippingAddress: (address: Partial<CustomerAddress>) => Promise<void>;
  toggleWishlist: (productId: number) => Promise<void>;
  toggleCompare: (productId: number) => void;
  loginCustomer: (email: string, password: string) => Promise<void>;
  registerCustomerAccount: (input: {
    email: string;
    password: string;
    firstName: string;
    lastName: string;
  }) => Promise<void>;
  logoutCustomer: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readGuestWishlist(): number[] {
  try {
    const raw = localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number).filter((n) => n > 0) : [];
  } catch {
    return [];
  }
}

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function readInitialCurrency(): SupportedCurrency {
  try {
    const saved = localStorage.getItem(CURRENCY_STORAGE_KEY);
    if (saved === 'NGN' || saved === 'USD' || saved === 'GBP') return saved;
  } catch {
    // ignore storage errors
  }
  return 'NGN';
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [currentPath, setCurrentPath] = useState<string>(
    () => window.location.pathname + window.location.search
  );
  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [cartLoading, setCartLoading] = useState<boolean>(true);
  const [cartDrawerOpen, setCartDrawerOpen] = useState<boolean>(false);

  const [customer, setCustomer] = useState<CustomerProfile | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);

  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState<boolean>(true);
  const [wishlistIds, setWishlistIds] = useState<number[]>(() => readGuestWishlist());
  const [compareIds, setCompareIds] = useState<number[]>([]);
  const [health, setHealth] = useState<IntegrationHealthStatus | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [theme, setTheme] = useState<ThemeMode>(() => readInitialTheme());
  const [currency, setCurrencyState] = useState<SupportedCurrency>(() => readInitialCurrency());
  const [rates, setRates] = useState<Record<SupportedCurrency, number>>({
    NGN: 1,
    USD: 0.000723,
    GBP: 0.000568,
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage quota errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const setCurrency = useCallback((nextCurrency: SupportedCurrency) => {
    setCurrencyState(nextCurrency);
    try {
      localStorage.setItem(CURRENCY_STORAGE_KEY, nextCurrency);
    } catch {
      // ignore storage quota errors
    }
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  const formatPrice = useCallback(
    (amountInNgn: string | number | undefined | null, overrideCurrency?: SupportedCurrency) => {
      return convertAndFormatMoney(amountInNgn, overrideCurrency || currency, rates);
    },
    [currency, rates]
  );

  const navigate = useCallback((to: string) => {
    if (to === window.location.pathname + window.location.search) return;
    window.history.pushState({}, '', to);
    setCurrentPath(window.location.pathname + window.location.search);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshCart = useCallback(async () => {
    setCartLoading(true);
    try {
      const res = await apiRequest<{ cart: CartState; cartToken?: string }>('/api/cart');
      if (res.cartToken) setInMemoryCartToken(res.cartToken);
      setCart(res.cart);
    } catch {
      // Keep current cart state on transient failure
    } finally {
      setCartLoading(false);
    }
  }, []);

  const syncAccountWishlist = useCallback(async () => {
    const guestList = readGuestWishlist();
    const wl = await apiRequest<{ productIds: number[] }>('/api/account/wishlist').catch(() => ({
      productIds: [] as number[],
    }));
    const remoteList = wl.productIds || [];
    const merged = Array.from(new Set([...guestList, ...remoteList]));
    setWishlistIds(merged);
    if (merged.length > remoteList.length) {
      await apiRequest('/api/account/wishlist', {
        method: 'PUT',
        body: { productIds: merged },
      }).catch(() => null);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    setAuthLoading(true);
    try {
      const res = await apiRequest<{ authenticated: boolean; customer: CustomerProfile | null }>(
        '/api/auth/session'
      );
      setCustomer(res.authenticated ? res.customer : null);
      if (res.authenticated) {
        await syncAccountWishlist();
      }
    } catch {
      setCustomer(null);
    } finally {
      setAuthLoading(false);
    }
  }, [syncAccountWishlist]);

  useEffect(() => {
    refreshCart();
    refreshSession();
    setCategoriesLoading(true);
    apiRequest<{ categories: ProductCategory[] }>('/api/categories')
      .then((res) => setCategories(res.categories || []))
      .catch(() => null)
      .finally(() => setCategoriesLoading(false));
    apiRequest<IntegrationHealthStatus>('/api/health')
      .then((res) => setHealth(res))
      .catch(() => null);
    apiRequest<CurrencyRatesPayload>('/api/currency/rates')
      .then((res) => {
        if (res && res.rates) {
          setRates({
            NGN: 1,
            USD: Number(res.rates.USD) || 0.000723,
            GBP: Number(res.rates.GBP) || 0.000568,
          });
        }
      })
      .catch(() => null);
  }, [refreshCart, refreshSession]);

  const addToCart = useCallback(
    async (productId: number, quantity = 1, variationId?: number) => {
      const res = await apiRequest<{ cart: CartState; cartToken?: string }>('/api/cart/add', {
        method: 'POST',
        body: { productId, quantity, variationId },
      });
      if (res.cartToken) setInMemoryCartToken(res.cartToken);
      setCart(res.cart);
      setCartDrawerOpen(true);
      showToast('Added to your shopping bag');
    },
    [showToast]
  );

  const updateCartQuantity = useCallback(async (key: string, quantity: number) => {
    const res = await apiRequest<{ cart: CartState; cartToken?: string }>('/api/cart/update', {
      method: 'POST',
      body: { key, quantity },
    });
    if (res.cartToken) setInMemoryCartToken(res.cartToken);
    setCart(res.cart);
  }, []);

  const applyCoupon = useCallback(
    async (code: string) => {
      const res = await apiRequest<{ cart: CartState; cartToken?: string }>('/api/cart/apply-coupon', {
        method: 'POST',
        body: { code },
      });
      if (res.cartToken) setInMemoryCartToken(res.cartToken);
      setCart(res.cart);
      showToast(`Coupon ${code.toUpperCase()} applied`);
    },
    [showToast]
  );

  const removeCoupon = useCallback(
    async (code: string) => {
      const res = await apiRequest<{ cart: CartState; cartToken?: string }>('/api/cart/remove-coupon', {
        method: 'POST',
        body: { code },
      });
      if (res.cartToken) setInMemoryCartToken(res.cartToken);
      setCart(res.cart);
      showToast(`Coupon ${code} removed`);
    },
    [showToast]
  );

  const selectShippingRate = useCallback(async (rateId: string) => {
    const res = await apiRequest<{ cart: CartState; cartToken?: string }>('/api/cart/select-shipping', {
      method: 'POST',
      body: { rateId },
    });
    if (res.cartToken) setInMemoryCartToken(res.cartToken);
    setCart(res.cart);
  }, []);

  const updateCartShippingAddress = useCallback(async (address: Partial<CustomerAddress>) => {
    const res = await apiRequest<{ cart: CartState; cartToken?: string }>('/api/cart/update-customer', {
      method: 'POST',
      body: address,
    });
    if (res.cartToken) setInMemoryCartToken(res.cartToken);
    setCart(res.cart);
  }, []);

  const toggleWishlist = useCallback(
    async (productId: number) => {
      const exists = wishlistIds.includes(productId);
      const next = exists
        ? wishlistIds.filter((id) => id !== productId)
        : [...wishlistIds, productId];
      setWishlistIds(next);
      try {
        localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      if (customer) {
        await apiRequest('/api/account/wishlist', {
          method: 'PUT',
          body: { productIds: next },
        }).catch(() => null);
      }
      showToast(exists ? 'Removed from wishlist' : 'Saved to wishlist');
    },
    [wishlistIds, customer, showToast]
  );

  const toggleCompare = useCallback(
    (productId: number) => {
      setCompareIds((prev) => {
        if (prev.includes(productId)) {
          return prev.filter((id) => id !== productId);
        }
        if (prev.length >= 3) {
          showToast('You can compare up to 3 formulations at a time');
          return prev;
        }
        showToast('Added to formula comparison');
        return [...prev, productId];
      });
    },
    [showToast]
  );

  const loginCustomer = useCallback(
    async (email: string, password: string) => {
      const res = await apiRequest<{ customer: CustomerProfile; sessionToken: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: { email, password },
        }
      );
      setInMemorySessionToken(res.sessionToken);
      setCustomer(res.customer);
      await syncAccountWishlist();
      showToast(`Welcome back, ${res.customer.first_name || res.customer.username}`);
    },
    [showToast, syncAccountWishlist]
  );

  const registerCustomerAccount = useCallback(
    async (input: { email: string; password: string; firstName: string; lastName: string }) => {
      const res = await apiRequest<{ customer: CustomerProfile; sessionToken: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: input,
        }
      );
      setInMemorySessionToken(res.sessionToken);
      setCustomer(res.customer);
      await syncAccountWishlist();
      showToast(`Account created for ${res.customer.first_name}`);
    },
    [showToast, syncAccountWishlist]
  );

  const logoutCustomer = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' }).catch(() => null);
    setInMemorySessionToken(null);
    setCustomer(null);
    showToast('You have been signed out');
  }, [showToast]);

  return (
    <StoreContext.Provider
      value={{
        cart,
        cartLoading,
        cartDrawerOpen,
        setCartDrawerOpen,
        customer,
        authLoading,
        categories,
        categoriesLoading,
        wishlistIds,
        compareIds,
        health,
        toastMessage,
        showToast,
        theme,
        toggleTheme,
        currency,
        setCurrency,
        rates,
        currencies: SUPPORTED_CURRENCIES,
        formatPrice,
        navigate,
        currentPath,
        refreshCart,
        addToCart,
        updateCartQuantity,
        applyCoupon,
        removeCoupon,
        selectShippingRate,
        updateCartShippingAddress,
        toggleWishlist,
        toggleCompare,
        loginCustomer,
        registerCustomerAccount,
        logoutCustomer,
        refreshSession,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
