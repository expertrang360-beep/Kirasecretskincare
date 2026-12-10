import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/apiClient';
import { applyPageSeo, buildBreadcrumbJsonLd } from '../lib/seo';
import type { Product, ProductCategory } from '../types/commerce';

interface ShopPageProps {
  categorySlug?: string;
  initialSearch?: string;
}

export function ShopPage({ categorySlug, initialSearch }: ShopPageProps) {
  const { categories, navigate, compareIds } = useStore();

  const [search, setSearch] = useState(initialSearch || '');
  const [selectedCategory, setSelectedCategory] = useState(categorySlug || '');
  const [sort, setSort] = useState<'featured' | 'newest' | 'bestselling' | 'price-asc' | 'price-desc' | 'rating'>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [page, setPage] = useState(1);
  const [columns, setColumns] = useState<2 | 3>(2);

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<ProductCategory | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    setSelectedCategory(categorySlug || '');
    setPage(1);
  }, [categorySlug]);

  useEffect(() => {
    setSearch(initialSearch || '');
    setPage(1);
  }, [initialSearch]);

  useEffect(() => {
    const siteUrl = (import.meta.env.VITE_SITE_URL as string | undefined) || window.location.origin;
    if (selectedCategory) {
      const found = categories.find((c) => c.slug === selectedCategory) || null;
      setActiveCategory(found);
      applyPageSeo({
        title: `${found?.name || selectedCategory} – Kira Secret Skincare`,
        description:
          found?.description || 'Explore curated skincare formulations by Kira Secret Skincare.',
        canonicalPath: `/product-category/${selectedCategory}`,
        jsonLd: buildBreadcrumbJsonLd(
          [
            { name: 'Home', path: '/' },
            { name: 'Shop', path: '/shop' },
            { name: found?.name || selectedCategory, path: `/product-category/${selectedCategory}` },
          ],
          siteUrl
        ),
      });
    } else if (search) {
      setActiveCategory(null);
      applyPageSeo({
        title: `Search: ${search} – Kira Secret Skincare`,
        description: `Browse skincare formulations matching "${search}" at Kira Secret Skincare.`,
        canonicalPath: `/search?q=${encodeURIComponent(search)}`,
        noIndex: true,
      });
    } else {
      setActiveCategory(null);
      applyPageSeo({
        title: 'Shop All Skincare – Kira Secret Skincare',
        description:
          'Browse all serums, barrier creams, gentle cleansers, and botanical essences from Kira Secret Skincare.',
        canonicalPath: '/shop',
        jsonLd: buildBreadcrumbJsonLd(
          [
            { name: 'Home', path: '/' },
            { name: 'Shop', path: '/shop' },
          ],
          siteUrl
        ),
      });
    }
  }, [selectedCategory, search, categories]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('perPage', '16');
    params.set('sort', sort);
    if (selectedCategory) params.set('category', selectedCategory);
    if (search.trim()) params.set('search', search.trim());
    if (inStockOnly) params.set('inStock', 'true');
    if (minPrice.trim()) params.set('minPrice', minPrice.trim());
    if (maxPrice.trim()) params.set('maxPrice', maxPrice.trim());

    apiRequest<{
      products: Product[];
      total: number;
      totalPages: number;
    }>(`/api/products?${params.toString()}`)
      .then((res) => {
        if (cancelled) return;
        setProducts(res.products || []);
        setTotal(res.total || 0);
        setTotalPages(res.totalPages || 1);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : 'Unable to load catalog');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, sort, selectedCategory, search, inStockOnly, minPrice, maxPrice, reloadTick]);

  const handleCategorySwitch = (slug: string) => {
    setPage(1);
    setSelectedCategory(slug);
    if (slug) {
      navigate(`/product-category/${slug}`);
    } else {
      navigate('/shop');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="border-b border-[#E6DFD5] dark:border-[#302923] pb-8">
        <p className="text-xs uppercase tracking-[0.16em] text-[#57534E] dark:text-[#B5ABA0]">
          {activeCategory ? 'Collection' : initialSearch ? 'Search Results' : 'All Formulations'}
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl text-[#1C1917] dark:text-[#F3EFE9]">
          {activeCategory
            ? activeCategory.name
            : initialSearch
              ? `Results for “${initialSearch}”`
              : 'Shop Skincare'}
        </h1>
        {activeCategory?.description && (
          <p className="mt-3 text-base text-[#57534E] dark:text-[#B5ABA0] max-w-2xl">
            {activeCategory.description}
          </p>
        )}
      </div>

      {/* Filter & Search Bar */}
      <div className="py-6 border-b border-[#E6DFD5] dark:border-[#302923] space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          {/* Category Filter Strip */}
          <div className="flex flex-nowrap overflow-x-auto pb-1 sm:pb-0 sm:flex-wrap items-center gap-2 -mx-1 px-1">
            <button
              type="button"
              onClick={() => handleCategorySwitch('')}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === ''
                  ? 'bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917]'
                  : 'bg-[#F3EFE9] dark:bg-[#1E1A17] text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]'
              }`}
            >
              All
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySwitch(cat.slug)}
                className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  selectedCategory === cat.slug
                    ? 'bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917]'
                    : 'bg-[#F3EFE9] dark:bg-[#1E1A17] text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]'
                }`}
              >
                {cat.name}{' '}
                <span
                  className={
                    selectedCategory === cat.slug
                      ? 'opacity-75'
                      : 'text-[#57534E]/75 dark:text-[#B5ABA0]/75'
                  }
                >
                  ({cat.count})
                </span>
              </button>
            ))}
          </div>

          {/* Search & Sort */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:w-56">
              <Search className="w-4 h-4 text-[#57534E] dark:text-[#B5ABA0] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by keyword..."
                className="w-full bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-md pl-9 pr-3 py-2 text-xs text-[#1C1917] dark:text-[#F3EFE9] focus:outline-none focus:border-[#7C5C3E] dark:focus:border-[#C8A47E]"
              />
            </div>

            <select
              aria-label="Sort products"
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as typeof sort);
                setPage(1);
              }}
              className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-md px-3 py-2 text-xs text-[#1C1917] dark:text-[#F3EFE9] focus:outline-none focus:border-[#7C5C3E] dark:focus:border-[#C8A47E]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="bestselling">Sort: Bestselling</option>
              <option value="newest">Sort: Newest</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="rating">Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Secondary Price & Stock Row */}
        <div className="flex flex-wrap items-center justify-between gap-4 text-xs text-[#57534E] dark:text-[#B5ABA0]">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#1C1917] dark:text-[#F3EFE9]">
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Refine:
            </span>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  setPage(1);
                }}
                className="accent-[#1C1917] dark:accent-[#C8A47E]"
              />
              <span>In stock only</span>
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Min price"
                className="w-24 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-md px-2.5 py-1.5 text-xs text-[#1C1917] dark:text-[#F3EFE9] tabular-nums"
              />
              <span>—</span>
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                placeholder="Max price"
                className="w-24 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-md px-2.5 py-1.5 text-xs text-[#1C1917] dark:text-[#F3EFE9] tabular-nums"
              />
            </div>
          </div>

          <div className="flex items-center gap-4 tabular-nums">
            {(selectedCategory || search || inStockOnly || minPrice || maxPrice) && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setSelectedCategory('');
                  setMinPrice('');
                  setMaxPrice('');
                  setInStockOnly(false);
                  setPage(1);
                  navigate('/shop');
                }}
                className="underline text-[#7C5C3E] dark:text-[#C8A47E] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
              >
                Clear filters
              </button>
            )}
            <div className="hidden md:inline-flex items-center gap-1 p-0.5 bg-[#F3EFE9] dark:bg-[#1E1A17] rounded-md">
              <button
                type="button"
                onClick={() => setColumns(2)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  columns === 2
                    ? 'bg-white dark:bg-[#2A241F] text-[#1C1917] dark:text-[#F3EFE9] shadow-xs'
                    : 'text-[#57534E] dark:text-[#B5ABA0]'
                }`}
              >
                2 Columns
              </button>
              <button
                type="button"
                onClick={() => setColumns(3)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                  columns === 3
                    ? 'bg-white dark:bg-[#2A241F] text-[#1C1917] dark:text-[#F3EFE9] shadow-xs'
                    : 'text-[#57534E] dark:text-[#B5ABA0]'
                }`}
              >
                3 Columns
              </button>
            </div>
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => navigate('/wishlist')}
                className="underline text-[#7C5C3E] dark:text-[#C8A47E] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
              >
                Compare Selected ({compareIds.length})
              </button>
            )}
            <span>
              {total} {total === 1 ? 'formulation' : 'formulations'}
            </span>
          </div>
        </div>
      </div>

      {/* Results Grid */}
      <div className="pt-8">
        {error ? (
          <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-lg p-8 text-center">
            <p className="text-sm text-[#991B1B] dark:text-[#FCA5A5]">{error}</p>
            <button
              type="button"
              onClick={() => setReloadTick((t) => t + 1)}
              className="mt-4 px-5 py-2 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs rounded-md"
            >
              Retry
            </button>
          </div>
        ) : loading ? (
          <div
            className={`grid grid-cols-2 gap-4 sm:gap-6 lg:gap-8 ${
              columns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
            }`}
          >
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="space-y-3 animate-pulse">
                <div className="aspect-[4/3] bg-[#F3EFE9] dark:bg-[#1E1A17] rounded-lg" />
                <div className="h-4 w-3/4 bg-[#F3EFE9] dark:bg-[#1E1A17] rounded" />
                <div className="h-4 w-1/2 bg-[#F3EFE9] dark:bg-[#1E1A17] rounded" />
              </div>
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="bg-[#F3EFE9]/60 dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-lg p-12 text-center">
            <p className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">
              No formulations match these filters
            </p>
            <p className="mt-2 text-sm text-[#57534E] dark:text-[#B5ABA0]">
              Try clearing your search keyword or adjusting price and category filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setSelectedCategory('');
                setMinPrice('');
                setMaxPrice('');
                setInStockOnly(false);
                navigate('/shop');
              }}
              className="mt-6 px-5 py-2.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <>
            <div
              className={`grid grid-cols-2 gap-4 sm:gap-6 lg:gap-8 ${
                columns === 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2'
              }`}
            >
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="mt-12 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-4 py-2 border border-[#E6DFD5] dark:border-[#302923] bg-white dark:bg-[#1E1A17] text-[#1C1917] dark:text-[#F3EFE9] rounded-md text-xs font-medium disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="px-4 text-xs text-[#57534E] dark:text-[#B5ABA0] tabular-nums">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-4 py-2 border border-[#E6DFD5] dark:border-[#302923] bg-white dark:bg-[#1E1A17] text-[#1C1917] dark:text-[#F3EFE9] rounded-md text-xs font-medium disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
