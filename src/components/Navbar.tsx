import { useEffect, useState } from 'react';
import { Heart, Menu, Moon, Search, ShoppingBag, Sun, User, X } from 'lucide-react';
import { CurrencySwitcher } from './CurrencySwitcher';
import { PWAInstallButton } from './PWAInstallButton';
import { useStore } from '../context/StoreContext';

export function Navbar() {
  const {
    cart,
    setCartDrawerOpen,
    customer,
    wishlistIds,
    theme,
    toggleTheme,
    navigate,
    currentPath,
    health,
    categories,
  } = useStore();

  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!mobileMenuOpen && !searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileMenuOpen, searchOpen]);

  const handleLink = (e: React.MouseEvent, to: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    setSearchOpen(false);
    navigate(to);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    navigate(q ? `/search?q=${encodeURIComponent(q)}` : '/shop');
  };

  const dynamicCategoryNav = categories.slice(0, 2).map((cat) => ({
    label: cat.name.split('/')[0].trim(),
    href: `/product-category/${cat.slug}`,
  }));

  const navItems = [
    { label: 'Shop', href: '/shop' },
    ...dynamicCategoryNav,
    { label: 'About', href: '/about' },
    { label: 'Contact', href: '/contact' },
  ];

  return (
    <>
      {!bannerDismissed && (
        <div className="bg-[#1C1917] dark:bg-[#0D0B0A] text-[#FAF8F5] border-b border-transparent dark:border-[#2C2620] text-xs py-2 px-4 flex items-center justify-between gap-4">
          <div className="w-6 hidden sm:block" />
          <p className="text-center tracking-wide truncate">
            {health?.mode === 'development-fixture' ? (
              <>
                Development Preview Mode — Connect WooCommerce &amp; Nomba in{' '}
                <a
                  href="/integration-setup"
                  onClick={(e) => handleLink(e, '/integration-setup')}
                  className="underline underline-offset-4 hover:text-[#E6DFD5]"
                >
                  Integration Setup
                </a>
              </>
            ) : (
              'Botanical & clinical skincare formulated for resilient, radiant skin · Nationwide delivery'
            )}
          </p>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="text-[#FAF8F5]/75 hover:text-[#FAF8F5] p-1 transition-colors shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 dark:bg-[#141210]/95 backdrop-blur-md border-b border-[#E6DFD5] dark:border-[#302923]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Single-element Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="md:hidden -ml-2 p-2.5 text-[#1C1917] dark:text-[#F3EFE9] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] rounded-md transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <a
              href="/"
              onClick={(e) => handleLink(e, '/')}
              className="font-display text-2xl sm:text-[26px] font-medium tracking-tight text-[#1C1917] dark:text-[#F3EFE9] whitespace-nowrap shrink-0"
            >
              Kira Secret
            </a>
          </div>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm text-[#57534E] dark:text-[#B5ABA0]"
          >
            {navItems.map((item) => {
              const active = currentPath.startsWith(item.href);
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleLink(e, item.href)}
                  className={`whitespace-nowrap shrink-0 py-1 border-b transition-colors duration-150 ${
                    active
                      ? 'text-[#1C1917] dark:text-[#F3EFE9] border-[#1C1917] dark:border-[#F3EFE9] font-medium'
                      : 'border-transparent hover:text-[#1C1917] dark:hover:text-[#F3EFE9] hover:border-[#7C5C3E] dark:hover:border-[#C8A47E]'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Essential Commerce Actions */}
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <PWAInstallButton variant="compact" />
            <CurrencySwitcher variant="compact" />

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#1C1917] dark:text-[#F3EFE9] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] rounded-md transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-[18px] h-[18px]" strokeWidth={1.6} />
              ) : (
                <Moon className="w-[18px] h-[18px]" strokeWidth={1.6} />
              )}
            </button>

            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search products"
              aria-expanded={searchOpen}
              className="min-w-[40px] min-h-[40px] flex items-center justify-center text-[#1C1917] dark:text-[#F3EFE9] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] rounded-md transition-colors"
            >
              <Search className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </button>

            <a
              href={customer ? '/my-account' : '/login'}
              onClick={(e) => handleLink(e, customer ? '/my-account' : '/login')}
              aria-label={customer ? 'My Account' : 'Sign in'}
              className="hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center text-[#1C1917] dark:text-[#F3EFE9] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] rounded-md transition-colors"
            >
              <User className="w-[18px] h-[18px]" strokeWidth={1.6} />
            </a>

            <a
              href="/wishlist"
              onClick={(e) => handleLink(e, '/wishlist')}
              aria-label={`Wishlist (${wishlistIds.length} items)`}
              className="hidden sm:flex min-w-[40px] min-h-[40px] items-center justify-center gap-1 px-2 text-[#1C1917] dark:text-[#F3EFE9] hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B] rounded-md transition-colors"
            >
              <Heart className="w-[18px] h-[18px]" strokeWidth={1.6} />
              {wishlistIds.length > 0 && (
                <span className="text-xs tabular-nums text-[#57534E] dark:text-[#B5ABA0]">{wishlistIds.length}</span>
              )}
            </a>

            <button
              type="button"
              onClick={() => setCartDrawerOpen(true)}
              aria-label={`Shopping bag (${cart.item_count} items)`}
              className="min-w-[44px] min-h-[40px] px-3 flex items-center justify-center gap-2 bg-[#1C1917] text-[#FAF8F5] hover:bg-[#332E2A] dark:bg-[#FAF8F5] dark:text-[#1C1917] dark:hover:bg-[#E6DFD5] rounded-md text-xs font-medium tracking-wide whitespace-nowrap shrink-0 transition-colors"
            >
              <ShoppingBag className="w-4 h-4" strokeWidth={1.6} />
              <span className="tabular-nums">Bag ({cart.item_count})</span>
            </button>
          </div>
        </div>

        {/* Inline Expandable Search Bar */}
        {searchOpen && (
          <div className="border-t border-[#E6DFD5] dark:border-[#302923] bg-[#FAF8F5] dark:bg-[#141210] px-4 sm:px-6 lg:px-8 py-3">
            <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto flex items-center gap-3">
              <Search className="w-4 h-4 text-[#57534E] dark:text-[#B5ABA0] shrink-0" />
              <label htmlFor="header-product-search" className="sr-only">
                Search products
              </label>
              <input
                id="header-product-search"
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search serums, ceramide creams, cleansers, SKU..."
                autoFocus
                className="w-full bg-transparent text-sm text-[#1C1917] dark:text-[#F3EFE9] placeholder:text-[#57534E]/70 dark:placeholder:text-[#B5ABA0]/70 py-2 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md whitespace-nowrap shrink-0 hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] transition-colors"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-2 text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            aria-hidden="true"
            className="fixed inset-0 bg-[#1C1917]/40 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="relative w-[86vw] max-w-[340px] bg-[#FAF8F5] dark:bg-[#141210] border-r border-transparent dark:border-[#302923] h-full flex flex-col justify-between p-6 overflow-y-auto shadow-xl"
          >
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-[#E6DFD5] dark:border-[#302923]">
                <span className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Kira Secret</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="p-2 text-[#1C1917] dark:text-[#F3EFE9]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form
                onSubmit={handleSearchSubmit}
                className="mt-5 flex items-center border border-[#E6DFD5] dark:border-[#302923] bg-white dark:bg-[#1E1A17] rounded-md px-3"
              >
                <Search className="w-4 h-4 text-[#57534E] dark:text-[#B5ABA0] shrink-0" />
                <label htmlFor="mobile-product-search" className="sr-only">
                  Search skincare
                </label>
                <input
                  id="mobile-product-search"
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search skincare..."
                  className="w-full py-2.5 px-2 text-sm text-[#1C1917] dark:text-[#F3EFE9] bg-transparent focus:outline-none"
                />
              </form>

              <nav className="mt-6 space-y-1">
                <a
                  href="/shop"
                  onClick={(e) => handleLink(e, '/shop')}
                  className="block py-3 text-base font-medium text-[#1C1917] dark:text-[#F3EFE9] border-b border-[#E6DFD5]/70 dark:border-[#302923]"
                >
                  Shop All Formulations
                </a>
                {categories.map((cat) => (
                  <a
                    key={cat.id}
                    href={`/product-category/${cat.slug}`}
                    onClick={(e) => handleLink(e, `/product-category/${cat.slug}`)}
                    className="block py-2.5 text-sm text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
                  >
                    {cat.name}
                  </a>
                ))}
                <div className="pt-4 border-t border-[#E6DFD5] dark:border-[#302923] space-y-1">
                  <a
                    href="/about"
                    onClick={(e) => handleLink(e, '/about')}
                    className="block py-2.5 text-sm text-[#1C1917] dark:text-[#F3EFE9]"
                  >
                    About the Brand
                  </a>
                  <a
                    href="/faq"
                    onClick={(e) => handleLink(e, '/faq')}
                    className="block py-2.5 text-sm text-[#1C1917] dark:text-[#F3EFE9]"
                  >
                    FAQ
                  </a>
                  <a
                    href="/track-order"
                    onClick={(e) => handleLink(e, '/track-order')}
                    className="block py-2.5 text-sm text-[#1C1917] dark:text-[#F3EFE9]"
                  >
                    Track Your Order
                  </a>
                  <a
                    href="/contact"
                    onClick={(e) => handleLink(e, '/contact')}
                    className="block py-2.5 text-sm text-[#1C1917] dark:text-[#F3EFE9]"
                  >
                    Contact &amp; Concierge
                  </a>
                  <a
                    href="/admin"
                    onClick={(e) => handleLink(e, '/admin')}
                    className="block py-2.5 text-sm text-[#7C5C3E] dark:text-[#C8A47E]"
                  >
                    Store Admin
                  </a>
                </div>
              </nav>
            </div>

            <div className="pt-6 border-t border-[#E6DFD5] dark:border-[#302923] space-y-3">
              <a
                href={customer ? '/my-account' : '/login'}
                onClick={(e) => handleLink(e, customer ? '/my-account' : '/login')}
                className="flex items-center gap-3 py-2 text-sm text-[#1C1917] dark:text-[#F3EFE9]"
              >
                <User className="w-4 h-4" />
                <span>{customer ? `Account (${customer.first_name})` : 'Sign In / Register'}</span>
              </a>
              <a
                href="/wishlist"
                onClick={(e) => handleLink(e, '/wishlist')}
                className="flex items-center gap-3 py-2 text-sm text-[#1C1917] dark:text-[#F3EFE9]"
              >
                <Heart className="w-4 h-4" />
                <span>Wishlist ({wishlistIds.length})</span>
              </a>
              <button
                type="button"
                onClick={toggleTheme}
                className="flex items-center gap-3 py-2 text-sm text-[#1C1917] dark:text-[#F3EFE9] w-full text-left"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
              </button>

              <PWAInstallButton variant="row" />

              <div className="pt-2">
                <p className="text-[11px] uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0] mb-2 font-medium">
                  Currency
                </p>
                <CurrencySwitcher variant="segmented" className="w-full justify-between" />
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
