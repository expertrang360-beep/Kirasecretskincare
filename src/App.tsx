/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { StoreProvider, useStore } from './context/StoreContext';
import {
  MyAccountPage,
  OrderDetailPage,
  OrderHistoryPage,
  TrackOrderPage,
} from './pages/AccountPages';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { AboutPage, ContactPage, FaqPage, PolicyPage } from './pages/BrandPages';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { HomePage } from './pages/HomePage';
import { IntegrationSetupPage } from './pages/IntegrationSetupPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { ShopPage } from './pages/ShopPage';
import { WishlistPage } from './pages/WishlistPage';

function StorefrontRouter() {
  const { currentPath, navigate, toastMessage } = useStore();
  const [pathname, searchString = ''] = currentPath.split('?');
  const cleanPath = pathname.replace(/\/+$/, '') || '/';
  const searchParams = new URLSearchParams(searchString);

  let pageContent: React.ReactNode;

  if (cleanPath === '/') {
    pageContent = <HomePage />;
  } else if (cleanPath === '/shop') {
    pageContent = <ShopPage />;
  } else if (cleanPath === '/search') {
    pageContent = <ShopPage initialSearch={searchParams.get('q') || ''} />;
  } else if (cleanPath.startsWith('/product-category/')) {
    const slug = decodeURIComponent(cleanPath.slice('/product-category/'.length));
    pageContent = <ShopPage categorySlug={slug} />;
  } else if (cleanPath.startsWith('/product/')) {
    const slug = decodeURIComponent(cleanPath.slice('/product/'.length));
    pageContent = <ProductDetailPage slug={slug} />;
  } else if (cleanPath === '/cart') {
    pageContent = <CartPage />;
  } else if (cleanPath === '/checkout') {
    pageContent = <CheckoutPage />;
  } else if (cleanPath === '/checkout/verify') {
    pageContent = <CheckoutPage verifyMode />;
  } else if (cleanPath === '/login') {
    pageContent = <LoginPage />;
  } else if (cleanPath === '/register') {
    pageContent = <RegisterPage />;
  } else if (cleanPath === '/my-account') {
    pageContent = <MyAccountPage />;
  } else if (cleanPath === '/my-account/orders') {
    pageContent = <OrderHistoryPage />;
  } else if (cleanPath.startsWith('/my-account/orders/')) {
    const orderId = Number(cleanPath.slice('/my-account/orders/'.length));
    pageContent = <OrderDetailPage orderId={orderId} />;
  } else if (cleanPath === '/wishlist') {
    pageContent = <WishlistPage />;
  } else if (cleanPath === '/track-order') {
    pageContent = <TrackOrderPage />;
  } else if (cleanPath === '/about') {
    pageContent = <AboutPage />;
  } else if (cleanPath === '/contact') {
    pageContent = <ContactPage />;
  } else if (cleanPath === '/faq') {
    pageContent = <FaqPage />;
  } else if (cleanPath === '/shipping-delivery') {
    pageContent = <PolicyPage type="shipping" />;
  } else if (cleanPath === '/returns-refunds') {
    pageContent = <PolicyPage type="returns" />;
  } else if (cleanPath === '/privacy-policy') {
    pageContent = <PolicyPage type="privacy" />;
  } else if (cleanPath === '/terms-and-conditions') {
    pageContent = <PolicyPage type="terms" />;
  } else if (cleanPath === '/integration-setup') {
    pageContent = <IntegrationSetupPage />;
  } else {
    pageContent = (
      <div className="max-w-lg mx-auto px-4 py-24 text-center space-y-4">
        <p className="text-xs uppercase tracking-wider text-[#7C5C3E]">404</p>
        <h1 className="font-display text-4xl text-[#1C1917]">Page Not Found</h1>
        <p className="text-sm text-[#57534E]">
          The page you requested could not be found. Browse our skincare collection instead.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-6 py-3 bg-[#1C1917] text-[#FAF8F5] text-sm rounded-md"
        >
          Explore Shop
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#1C1917]">
      <Navbar />
      <main className="flex-1">{pageContent}</main>
      <Footer />
      <CartDrawer />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 bg-[#1C1917] text-[#FAF8F5] text-xs font-medium px-4 py-3 rounded-md shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <StorefrontRouter />
    </StoreProvider>
  );
}
