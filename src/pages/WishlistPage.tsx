import { useEffect, useState } from 'react';
import { ProductCard } from '../components/ProductCard';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/apiClient';
import { formatMoney } from '../lib/format';
import { applyPageSeo } from '../lib/seo';
import type { Product } from '../types/commerce';

export function WishlistPage() {
  const { wishlistIds, compareIds, toggleCompare, addToCart, navigate, showToast } = useStore();
  const [resolvedProducts, setResolvedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    applyPageSeo({
      title: 'Wishlist & Formula Comparison – Kira Secret Skincare',
      description: 'Review your saved Kira Secret Skincare wishlist and compare formulations side by side.',
      canonicalPath: '/wishlist',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    const combinedIds = Array.from(new Set([...wishlistIds, ...compareIds]));
    if (!combinedIds.length) {
      setResolvedProducts([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    apiRequest<{ products: Product[] }>(`/api/products/by-ids?ids=${combinedIds.join(',')}`)
      .then((res) => {
        if (!cancelled) setResolvedProducts(res.products || []);
      })
      .catch(() => {
        if (!cancelled) setResolvedProducts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [wishlistIds, compareIds]);

  const wishlistedProducts = resolvedProducts.filter((p) => wishlistIds.includes(p.id));
  const comparedProducts = resolvedProducts.filter((p) => compareIds.includes(p.id));

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-14">
      <section>
        <div className="border-b border-[#E6DFD5] dark:border-[#302923] pb-6">
          <h1 className="font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9]">Saved Wishlist</h1>
          <p className="mt-1 text-sm text-[#57534E] dark:text-[#B5ABA0]">
            Saved items stay in your browser and synchronize to your customer account when signed in.
          </p>
        </div>

        {loading ? (
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8">
            {[1, 2].map((n) => (
              <div key={n} className="space-y-3 animate-pulse">
                <div className="aspect-[4/3] bg-[#F3EFE9] dark:bg-[#1E1A17] rounded-lg" />
                <div className="h-4 w-2/3 bg-[#F3EFE9] dark:bg-[#1E1A17] rounded" />
                <div className="h-4 w-1/3 bg-[#F3EFE9] dark:bg-[#1E1A17] rounded" />
              </div>
            ))}
          </div>
        ) : wishlistedProducts.length === 0 ? (
          <div className="mt-8 bg-[#F3EFE9]/60 dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-lg p-12 text-center">
            <p className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">No items saved yet</p>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="mt-5 px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm rounded-md"
            >
              Browse Formulations
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8">
            {wishlistedProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>

      {/* Formula Comparison Section */}
      {comparedProducts.length > 0 && (
        <section className="pt-8 border-t border-[#E6DFD5] dark:border-[#302923]">
          <h2 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9] mb-6">Formula Comparison</h2>
          <div className="overflow-x-auto bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E6DFD5] dark:border-[#302923]">
                <tr>
                  <th className="py-4 px-5 text-xs uppercase text-[#57534E] dark:text-[#B5ABA0] w-44">
                    Attribute
                  </th>
                  {comparedProducts.map((p) => (
                    <th key={p.id} className="py-4 px-5 font-medium text-[#1C1917] dark:text-[#F3EFE9] min-w-[200px]">
                      <div className="flex items-center justify-between gap-2">
                        <a
                          href={`/product/${p.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(`/product/${p.slug}`);
                          }}
                          className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E] line-clamp-2"
                        >
                          {p.name}
                        </a>
                        <button
                          type="button"
                          onClick={() => toggleCompare(p.id)}
                          className="text-xs underline text-[#57534E] dark:text-[#B5ABA0] font-normal shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DFD5] dark:divide-[#302923]">
                <tr>
                  <td className="py-3.5 px-5 text-[#57534E] dark:text-[#B5ABA0]">Price</td>
                  {comparedProducts.map((p) => (
                    <td key={p.id} className="py-3.5 px-5 tabular-nums font-semibold text-[#1C1917] dark:text-[#F3EFE9]">
                      {formatMoney(p.price)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-5 text-[#57534E] dark:text-[#B5ABA0]">Category</td>
                  {comparedProducts.map((p) => (
                    <td key={p.id} className="py-3.5 px-5 text-[#1C1917] dark:text-[#F3EFE9]">
                      {p.categories.map((c) => c.name).join(', ')}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-5 text-[#57534E] dark:text-[#B5ABA0]">Availability</td>
                  {comparedProducts.map((p) => (
                    <td key={p.id} className="py-3.5 px-5 text-[#1C1917] dark:text-[#F3EFE9]">
                      {p.stock_status === 'instock' ? 'In Stock' : 'Out of Stock'}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-5 text-[#57534E] dark:text-[#B5ABA0]">Key Focus</td>
                  {comparedProducts.map((p) => (
                    <td key={p.id} className="py-3.5 px-5 text-[#57534E] dark:text-[#B5ABA0]">
                      {p.short_description}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-3.5 px-5 text-[#57534E] dark:text-[#B5ABA0]">Action</td>
                  {comparedProducts.map((p) => (
                    <td key={p.id} className="py-3.5 px-5">
                      <button
                        type="button"
                        disabled={p.stock_status === 'outofstock'}
                        onClick={async () => {
                          if (p.type === 'variable') {
                            navigate(`/product/${p.slug}`);
                            return;
                          }
                          try {
                            await addToCart(p.id, 1);
                          } catch (err) {
                            showToast(err instanceof Error ? err.message : 'Unable to add item');
                          }
                        }}
                        className="px-4 py-2 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md disabled:bg-[#E6DFD5] disabled:text-[#57534E] dark:disabled:bg-[#2A241F] dark:disabled:text-[#78716C]"
                      >
                        {p.stock_status === 'outofstock'
                          ? 'Sold Out'
                          : p.type === 'variable'
                            ? 'Select Option'
                            : 'Add to Bag'}
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
