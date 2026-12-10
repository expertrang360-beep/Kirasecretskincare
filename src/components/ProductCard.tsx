import { useState } from 'react';
import { Heart, Scale, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney } from '../lib/format';
import type { Product } from '../types/commerce';
import { SmartImage } from './SmartImage';

interface ProductCardProps {
  product: Product;
}

export function ProductCard({ product }: ProductCardProps) {
  const { navigate, addToCart, wishlistIds, toggleWishlist, compareIds, toggleCompare, showToast } =
    useStore();
  const [adding, setAdding] = useState(false);

  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);
  const isOutOfStock = product.stock_status === 'outofstock';
  const primaryCategory = product.categories[0]?.name || 'Skincare';
  const primaryImage = product.images[0];

  const handleOpenProduct = (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(`/product/${product.slug}`);
  };

  const handleQuickAdd = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOutOfStock) return;
    if (product.type === 'variable') {
      navigate(`/product/${product.slug}`);
      return;
    }
    setAdding(true);
    try {
      await addToCart(product.id, 1);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to add item');
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="group flex flex-col min-w-0">
      <div className="relative aspect-[4/3] w-full bg-[#F3EFE9] dark:bg-[#1E1A17] overflow-hidden rounded-lg">
        <a
          href={`/product/${product.slug}`}
          onClick={handleOpenProduct}
          className="block w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.02]"
        >
          <SmartImage
            src={primaryImage?.src}
            alt={primaryImage?.alt || product.name}
            className="w-full h-full object-cover"
          />
        </a>

        <div className="absolute top-2 right-2 sm:top-3 sm:right-3 flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => toggleCompare(product.id)}
            aria-label={isCompared ? `Remove ${product.name} from comparison` : `Compare ${product.name}`}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center transition-colors ${
              isCompared
                ? 'bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917]'
                : 'bg-[#FAF8F5]/90 dark:bg-[#141210]/85 text-[#1C1917] dark:text-[#F3EFE9] hover:bg-white dark:hover:bg-[#1E1A17]'
            }`}
          >
            <Scale className="w-3.5 h-3.5 sm:w-4 sm:h-4" strokeWidth={1.6} />
          </button>
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-md flex items-center justify-center transition-colors ${
              isWishlisted
                ? 'bg-[#7C5C3E] text-[#FAF8F5] dark:bg-[#C8A47E] dark:text-[#141210]'
                : 'bg-[#FAF8F5]/90 dark:bg-[#141210]/85 text-[#1C1917] dark:text-[#F3EFE9] hover:bg-white dark:hover:bg-[#1E1A17]'
            }`}
          >
            <Heart
              className="w-3.5 h-3.5 sm:w-4 sm:h-4"
              strokeWidth={1.6}
              fill={isWishlisted ? 'currentColor' : 'none'}
            />
          </button>
        </div>
      </div>

      <div className="pt-3 sm:pt-4 flex-1 flex flex-col justify-between gap-2.5 sm:gap-3">
        <div className="min-w-0">
          {/* Unboxed clean metadata with typographic separator */}
          <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs tracking-wide uppercase text-[#57534E] dark:text-[#B5ABA0] truncate">
            <span className="truncate">{primaryCategory}</span>
            <span aria-hidden="true" className="shrink-0">·</span>
            <span
              className={`shrink-0 ${
                isOutOfStock
                  ? 'text-[#991B1B] dark:text-[#FCA5A5]'
                  : 'text-[#57534E] dark:text-[#B5ABA0]'
              }`}
            >
              {isOutOfStock ? 'Sold Out' : product.on_sale ? 'Sale' : 'In Stock'}
            </span>
          </div>

          <h3 className="mt-1 sm:mt-1.5 font-sans text-sm sm:text-base font-medium text-[#1C1917] dark:text-[#F3EFE9] leading-snug line-clamp-2">
            <a
              href={`/product/${product.slug}`}
              onClick={handleOpenProduct}
              className="hover:text-[#7C5C3E] dark:hover:text-[#C8A47E] transition-colors"
            >
              {product.name}
            </a>
          </h3>

          <p className="hidden sm:line-clamp-2 mt-1 text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
            {product.short_description}
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 border-t border-[#E6DFD5] dark:border-[#302923]">
          <div className="flex items-baseline gap-1.5 sm:gap-2 tabular-nums min-w-0">
            <span className="text-sm sm:text-[15px] font-semibold text-[#1C1917] dark:text-[#F3EFE9] truncate">
              {formatMoney(product.price)}
            </span>
            {product.on_sale && product.regular_price && (
              <span className="text-[11px] sm:text-xs text-[#57534E] dark:text-[#B5ABA0] line-through truncate">
                {formatMoney(product.regular_price)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={isOutOfStock || adding}
            onClick={handleQuickAdd}
            className={`w-full sm:w-auto px-3 py-2 text-[11px] sm:text-xs font-medium rounded-md flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              isOutOfStock
                ? 'bg-[#F3EFE9] dark:bg-[#241F1B] text-[#57534E] dark:text-[#B5ABA0] cursor-not-allowed'
                : 'bg-[#1C1917] text-[#FAF8F5] hover:bg-[#332E2A] dark:bg-[#FAF8F5] dark:text-[#1C1917] dark:hover:bg-[#E6DFD5]'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>
              {isOutOfStock
                ? 'Sold Out'
                : adding
                  ? 'Adding...'
                  : product.type === 'variable'
                    ? 'Select Option'
                    : 'Add to Bag'}
            </span>
          </button>
        </div>
      </div>
    </article>
  );
}
