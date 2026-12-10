import { useState } from 'react';
import { MessageCircle, Moon, Sun } from 'lucide-react';
import { CurrencySwitcher } from './CurrencySwitcher';
import { PWAInstallButton } from './PWAInstallButton';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/apiClient';

export function Footer() {
  const { navigate, categories, showToast, theme, toggleTheme } = useStore();
  const [email, setEmail] = useState('');
  const [subscribing, setSubscribing] = useState(false);

  const whatsappNumber = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || '';
  const cleanWa = whatsappNumber.replace(/[^0-9]/g, '');

  const handleLink = (e: React.MouseEvent, to: string) => {
    e.preventDefault();
    navigate(to);
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubscribing(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: { email },
      });
      setEmail('');
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to subscribe');
    } finally {
      setSubscribing(false);
    }
  };

  return (
    <footer className="bg-[#F3EFE9] dark:bg-[#1A1613] border-t border-[#E6DFD5] dark:border-[#302923] text-[#1C1917] dark:text-[#F3EFE9] mt-20">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8">
          {/* Brand & Newsletter */}
          <div className="lg:col-span-4 space-y-4">
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9] inline-block"
            >
              Kira Secret Skincare
            </a>
            <p className="text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed max-w-sm">
              Thoughtfully formulated skincare rooted in botanical clarity and barrier-first hydration.
            </p>

            <form onSubmit={handleSubscribe} className="pt-2 space-y-2 max-w-sm">
              <label
                htmlFor="footer-newsletter"
                className="block text-xs font-medium uppercase tracking-wide text-[#57534E] dark:text-[#B5ABA0]"
              >
                Journal &amp; Restock Notes
              </label>
              <div className="flex gap-2">
                <input
                  id="footer-newsletter"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded-md px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#F3EFE9] focus:outline-none focus:border-[#7C5C3E] dark:focus:border-[#C8A47E]"
                />
                <button
                  type="submit"
                  disabled={subscribing}
                  className="px-4 py-2.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] transition-colors whitespace-nowrap"
                >
                  {subscribing ? 'Joining...' : 'Subscribe'}
                </button>
              </div>
            </form>
          </div>

          {/* Shop */}
          <div className="lg:col-span-2 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0] font-sans">
              Shop
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href="/shop"
                  onClick={(e) => handleLink(e, '/shop')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  All Products
                </a>
              </li>
              {categories.slice(0, 6).map((cat) => (
                <li key={cat.id}>
                  <a
                    href={`/product-category/${cat.slug}`}
                    onClick={(e) => handleLink(e, `/product-category/${cat.slug}`)}
                    className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                  >
                    {cat.name}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Account & Care */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0] font-sans">
              Customer Care
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href="/my-account"
                  onClick={(e) => handleLink(e, '/my-account')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  My Account
                </a>
              </li>
              <li>
                <a
                  href="/track-order"
                  onClick={(e) => handleLink(e, '/track-order')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Track Your Order
                </a>
              </li>
              <li>
                <a
                  href="/my-account/orders"
                  onClick={(e) => handleLink(e, '/my-account/orders')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Order History
                </a>
              </li>
              <li>
                <a
                  href="/wishlist"
                  onClick={(e) => handleLink(e, '/wishlist')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Saved Wishlist
                </a>
              </li>
              <li>
                <a
                  href="/faq"
                  onClick={(e) => handleLink(e, '/faq')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Frequently Asked Questions
                </a>
              </li>
              <li>
                <a
                  href="/shipping-delivery"
                  onClick={(e) => handleLink(e, '/shipping-delivery')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Shipping &amp; Delivery
                </a>
              </li>
              <li>
                <a
                  href="/returns-refunds"
                  onClick={(e) => handleLink(e, '/returns-refunds')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Returns &amp; Refunds
                </a>
              </li>
            </ul>
          </div>

          {/* Company & Concierge */}
          <div className="lg:col-span-3 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0] font-sans">
              Brand &amp; Legal
            </h3>
            <ul className="space-y-2.5 text-sm">
              <li>
                <a
                  href="/about"
                  onClick={(e) => handleLink(e, '/about')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  About Kira Secret
                </a>
              </li>
              <li>
                <a
                  href="/contact"
                  onClick={(e) => handleLink(e, '/contact')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Contact Us
                </a>
              </li>
              <li>
                <a
                  href="/privacy-policy"
                  onClick={(e) => handleLink(e, '/privacy-policy')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Privacy Policy
                </a>
              </li>
              <li>
                <a
                  href="/terms-and-conditions"
                  onClick={(e) => handleLink(e, '/terms-and-conditions')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Terms &amp; Conditions
                </a>
              </li>
              <li>
                <a
                  href="/integration-setup"
                  onClick={(e) => handleLink(e, '/integration-setup')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  WooCommerce &amp; Nomba Setup
                </a>
              </li>
              <li>
                <a
                  href="/admin"
                  onClick={(e) => handleLink(e, '/admin')}
                  className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                >
                  Store Admin
                </a>
              </li>
            </ul>

            <div className="pt-3 flex flex-wrap gap-2">
              {cleanWa ? (
                <a
                  href={`https://wa.me/${cleanWa}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded-md text-xs font-medium text-[#1C1917] dark:text-[#F3EFE9] hover:border-[#7C5C3E] dark:hover:border-[#C8A47E] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#7C5C3E] dark:text-[#C8A47E]" />
                  <span>WhatsApp Skincare Concierge</span>
                </a>
              ) : (
                <a
                  href="/contact"
                  onClick={(e) => handleLink(e, '/contact')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded-md text-xs font-medium text-[#1C1917] dark:text-[#F3EFE9] hover:border-[#7C5C3E] dark:hover:border-[#C8A47E] transition-colors"
                >
                  <MessageCircle className="w-4 h-4 text-[#7C5C3E] dark:text-[#C8A47E]" />
                  <span>Skincare Concierge Support</span>
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#E6DFD5] dark:border-[#302923] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#57534E] dark:text-[#B5ABA0]">
          <p>© {new Date().getFullYear()} Kira Secret Skincare. All rights reserved.</p>
          <div className="flex flex-wrap items-center gap-4">
            <PWAInstallButton variant="button" />
            <CurrencySwitcher variant="compact" />
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 text-xs text-[#1C1917] dark:text-[#F3EFE9] hover:text-[#7C5C3E] dark:hover:text-[#C8A47E] transition-colors"
            >
              {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{theme === 'dark' ? 'Light Appearance' : 'Dark Appearance'}</span>
            </button>
            <span aria-hidden="true">·</span>
            <p>Headless Storefront connected to WooCommerce</p>
          </div>
        </div>
      </div>
    </footer>
  );
}
