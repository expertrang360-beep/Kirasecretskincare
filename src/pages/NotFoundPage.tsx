import { useEffect, useState } from 'react';
import { Compass, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { applyPageSeo } from '../lib/seo';

export function NotFoundPage() {
  const { navigate, categories } = useStore();
  const [query, setQuery] = useState('');

  useEffect(() => {
    applyPageSeo({
      title: 'Page Not Found – Kira Secret Skincare',
      description: 'The requested skincare page could not be located. Browse our curated botanical formulations.',
      noIndex: true,
      canonicalPath: '/404',
    });
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-20 sm:py-28 text-center">
      <div className="max-w-xl mx-auto space-y-6">
        <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-[#F5EFE6] dark:bg-[#2A241F] text-[#7C5C3E] dark:text-[#C8A47E] mx-auto">
          <Compass className="w-6 h-6 stroke-[1.5]" />
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.2em] text-[#7C5C3E] dark:text-[#C8A47E] font-medium">
            Error 404
          </p>
          <h1 className="mt-2 font-display text-4xl sm:text-5xl text-[#1C1917] dark:text-[#F3EFE9]">
            Formulation Not Found
          </h1>
          <p className="mt-3 text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
            The page or product you are looking for has been moved, renamed, or is currently unavailable.
            Search our catalog below or explore our core skincare categories.
          </p>
        </div>

        {/* Search input */}
        <form onSubmit={handleSearch} className="relative max-w-md mx-auto">
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search serums, creams, cleansers..."
            className="w-full pl-11 pr-24 py-3 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-full text-xs text-[#1C1917] dark:text-[#F3EFE9] focus:outline-none focus:border-[#7C5C3E] dark:focus:border-[#C8A47E] shadow-xs"
          />
          <Search className="w-4 h-4 text-[#57534E] dark:text-[#B5ABA0] absolute left-4 top-1/2 -translate-y-1/2" />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 px-4 py-2 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-full hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] transition-colors"
          >
            Search
          </button>
        </form>

        {/* Quick Category Suggestions */}
        {categories.length > 0 && (
          <div className="pt-4 space-y-2">
            <p className="text-xs uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0]">
              Popular Categories
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {categories.slice(0, 6).map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => navigate(`/product-category/${cat.slug}`)}
                  className="px-3 py-1.5 bg-[#F3EFE9] dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-xs font-medium text-[#1C1917] dark:text-[#F3EFE9] rounded-full hover:border-[#7C5C3E] dark:hover:border-[#C8A47E] transition-colors"
                >
                  {cat.name}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2">
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="inline-flex items-center gap-2 px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] transition-colors"
          >
            Explore Complete Catalog
          </button>
        </div>
      </div>
    </div>
  );
}
