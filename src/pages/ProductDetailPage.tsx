import { useEffect, useMemo, useState } from 'react';
import { Check, Heart, Minus, Plus, Scale, Share2, ShoppingBag, Star } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/apiClient';
import { formatDateShort } from '../lib/format';
import { applyPageSeo, buildProductJsonLd } from '../lib/seo';
import type { Product, ProductReview } from '../types/commerce';

export function ProductDetailPage({ slug }: { slug: string }) {
  const {
    customer,
    navigate,
    addToCart,
    wishlistIds,
    toggleWishlist,
    compareIds,
    toggleCompare,
    showToast,
    formatPrice,
    currency,
  } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [related, setRelated] = useState<Product[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  // Review form state
  const [reviewerName, setReviewerName] = useState('');
  const [reviewerEmail, setReviewerEmail] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [reviewNotice, setReviewNotice] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    if (customer) {
      setReviewerName((v) => v || `${customer.first_name} ${customer.last_name}`.trim());
      setReviewerEmail((v) => v || customer.email || '');
    }
  }, [customer]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    setActiveImageIdx(0);
    setQuantity(1);

    apiRequest<{ product: Product; related: Product[]; reviews: ProductReview[] }>(
      `/api/products/${encodeURIComponent(slug)}`
    )
      .then((res) => {
        if (cancelled) return;
        setProduct(res.product);
        setRelated(res.related || []);
        setReviews(res.reviews || []);

        const initialOpts: Record<string, string> = {};
        if (res.product.type === 'variable' && res.product.variations.length > 0) {
          for (const attr of res.product.variations[0].attributes) {
            initialOpts[attr.name] = attr.option;
          }
        }
        setSelectedOptions(initialOpts);

        const siteUrl = (import.meta.env.VITE_SITE_URL as string | undefined) || window.location.origin;
        applyPageSeo({
          title: `${res.product.name} – Kira Secret Skincare`,
          description: res.product.short_description || res.product.name,
          canonicalPath: `/product/${res.product.slug}`,
          ogType: 'product',
          image: res.product.images[0]?.src,
          jsonLd: buildProductJsonLd(res.product, siteUrl),
        });
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Product unavailable');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [slug]);

  const [copiedLink, setCopiedLink] = useState(false);

  const activeVariation = useMemo(() => {
    if (!product || product.type !== 'variable' || !product.variations.length) return null;
    return (
      product.variations.find((v) =>
        v.attributes.every((a) => {
          const matchKey = Object.keys(selectedOptions).find(
            (k) => k.toLowerCase() === a.name.toLowerCase()
          );
          if (!matchKey || !a.option) return true;
          return selectedOptions[matchKey]?.toLowerCase() === a.option.toLowerCase();
        })
      ) || product.variations[0]
    );
  }, [product, selectedOptions]);

  const galleryImages = useMemo(() => {
    if (!product) return [];
    const base = [...product.images];
    if (
      activeVariation?.image?.src &&
      !base.some((img) => img.src === activeVariation.image?.src)
    ) {
      base.unshift(activeVariation.image);
    }
    return base;
  }, [product, activeVariation]);

  useEffect(() => {
    if (!activeVariation?.image?.src) return;
    const idx = galleryImages.findIndex((img) => img.src === activeVariation.image?.src);
    if (idx >= 0) setActiveImageIdx(idx);
  }, [activeVariation, galleryImages]);

  const descriptionParagraphs = useMemo(() => {
    if (!product) return [];
    const raw = product.description || product.short_description || '';
    if (!raw.trim()) return [];
    const doc = new DOMParser().parseFromString(raw, 'text/html');
    const blocks = (doc.body.textContent || '')
      .split(/\n{2,}|(?:\r?\n)/)
      .map((line) => line.trim())
      .filter(Boolean);
    return blocks.length ? blocks : [product.short_description].filter(Boolean);
  }, [product]);

  if (loading) {
    return (
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 grid grid-cols-1 lg:grid-cols-12 gap-12 animate-pulse">
        <div className="lg:col-span-7 aspect-[4/3] bg-[#F3EFE9] dark:bg-[#1E1A17] rounded-xl" />
        <div className="lg:col-span-5 space-y-4">
          <div className="h-8 w-3/4 bg-[#F3EFE9] dark:bg-[#1E1A17] rounded" />
          <div className="h-6 w-1/3 bg-[#F3EFE9] dark:bg-[#1E1A17] rounded" />
          <div className="h-24 w-full bg-[#F3EFE9] dark:bg-[#1E1A17] rounded" />
        </div>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="max-w-xl mx-auto px-4 py-20 text-center">
        <h1 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9]">Product Unavailable</h1>
        <p className="mt-3 text-sm text-[#57534E] dark:text-[#B5ABA0]">{error || 'This formulation could not be found.'}</p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-6 px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm rounded-md"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  const displayPrice = activeVariation ? activeVariation.price : product.price;
  const displayRegular = activeVariation ? activeVariation.regular_price : product.regular_price;
  const displayOnSale = activeVariation ? activeVariation.on_sale : product.on_sale;
  const displaySku = activeVariation?.sku || product.sku;
  const displayStockStatus = activeVariation ? activeVariation.stock_status : product.stock_status;
  const displayStockQty = activeVariation ? activeVariation.stock_quantity : product.stock_quantity;
  const isOutOfStock = displayStockStatus === 'outofstock';
  const isWishlisted = wishlistIds.includes(product.id);
  const isCompared = compareIds.includes(product.id);

  const handleAddToCart = async () => {
    if (isOutOfStock) return;
    setAdding(true);
    try {
      await addToCart(product.id, quantity, activeVariation?.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add item to bag');
    } finally {
      setAdding(false);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    setReviewNotice(null);
    setReviewError(null);
    try {
      const res = await apiRequest<{ review: ProductReview; message: string }>('/api/reviews', {
        method: 'POST',
        body: {
          productId: product.id,
          reviewer: reviewerName,
          reviewerEmail,
          review: reviewText,
          rating,
        },
      });
      if (!customer) {
        setReviewerName('');
        setReviewerEmail('');
      }
      setReviewText('');
      setRating(5);
      setReviewNotice(res.message);
      showToast(res.message);
      if (res.review.status === 'approved') {
        setReviews((prev) => [res.review, ...prev]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit review';
      setReviewError(msg);
      showToast(msg);
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="pb-20 sm:pb-12">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-14">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-[#57534E] dark:text-[#B5ABA0] flex items-center gap-2 mb-8">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
          >
            Home
          </a>
          <span aria-hidden="true">/</span>
          <a
            href="/shop"
            onClick={(e) => {
              e.preventDefault();
              navigate('/shop');
            }}
            className="hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
          >
            Shop
          </a>
          {product.categories[0] && (
            <>
              <span aria-hidden="true">/</span>
              <a
                href={`/product-category/${product.categories[0].slug}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/product-category/${product.categories[0].slug}`);
                }}
                className="hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
              >
                {product.categories[0].name}
              </a>
            </>
          )}
          <span aria-hidden="true">/</span>
          <span className="text-[#1C1917] dark:text-[#F3EFE9] truncate">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Gallery */}
          <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
            <div className="aspect-[4/3] w-full rounded-xl overflow-hidden bg-[#F3EFE9] dark:bg-[#1E1A17]">
              <SmartImage
                src={galleryImages[activeImageIdx]?.src}
                alt={galleryImages[activeImageIdx]?.alt || product.name}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>

            {galleryImages.length > 1 && (
              <div className="grid grid-cols-4 sm:grid-cols-5 gap-3">
                {galleryImages.map((img, idx) => (
                  <button
                    key={`${img.id}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`aspect-[4/3] rounded-md overflow-hidden border transition-colors ${
                      activeImageIdx === idx
                        ? 'border-[#1C1917] dark:border-[#F3EFE9]'
                        : 'border-[#E6DFD5] dark:border-[#302923] opacity-75 hover:opacity-100'
                    }`}
                  >
                    <SmartImage src={img.src} alt={img.alt || product.name} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
            <div>
              <div className="flex items-center gap-2 text-xs uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0]">
                <span>{product.categories[0]?.name || 'Skincare'}</span>
                {displaySku && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">SKU {displaySku}</span>
                  </>
                )}
              </div>

              <h1 className="mt-2 font-display text-3xl sm:text-4xl text-[#1C1917] dark:text-[#F3EFE9] leading-tight">
                {product.name}
              </h1>

              <div className="mt-3 flex items-center justify-between gap-4">
                <div className="flex items-baseline gap-3 tabular-nums">
                  <span className="text-2xl font-semibold text-[#1C1917] dark:text-[#F3EFE9]">
                    {formatPrice(displayPrice)}
                  </span>
                  {displayOnSale && displayRegular && (
                    <span className="text-sm text-[#57534E] dark:text-[#B5ABA0] line-through">
                      {formatPrice(displayRegular)}
                    </span>
                  )}
                  {currency !== 'NGN' && (
                    <span className="text-xs text-[#7C5C3E] dark:text-[#C8A47E] bg-[#F5EFE6] dark:bg-[#2A241F] px-2 py-0.5 rounded">
                      ~ {currency}
                    </span>
                  )}
                </div>

                {product.rating_count > 0 && (
                  <div className="flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#B5ABA0] tabular-nums">
                    <Star className="w-4 h-4 text-[#7C5C3E] dark:text-[#C8A47E]" fill="currentColor" />
                    <span className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">{product.average_rating}</span>
                    <span>({product.rating_count})</span>
                  </div>
                )}
              </div>

              <p className="mt-4 text-sm sm:text-base text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
                {product.short_description}
              </p>
            </div>

            {/* Variation Selectors */}
            {product.type === 'variable' &&
              product.attributes
                .filter((a) => a.variation)
                .map((attr) => (
                  <div key={attr.name} className="space-y-2 pt-2 border-t border-[#E6DFD5] dark:border-[#302923]">
                    <span className="block text-xs font-medium uppercase tracking-wide text-[#57534E] dark:text-[#B5ABA0]">
                      {attr.name}: <span className="text-[#1C1917] dark:text-[#F3EFE9]">{selectedOptions[attr.name]}</span>
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {attr.options.map((opt) => {
                        const selected = selectedOptions[attr.name] === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() =>
                              setSelectedOptions((prev) => ({ ...prev, [attr.name]: opt }))
                            }
                            className={`px-4 py-2 text-xs font-medium rounded-md border transition-colors ${
                              selected
                                ? 'bg-[#1C1917] text-[#FAF8F5] border-[#1C1917] dark:bg-[#FAF8F5] dark:text-[#1C1917] dark:border-[#FAF8F5]'
                                : 'bg-white dark:bg-[#1E1A17] text-[#1C1917] dark:text-[#F3EFE9] border-[#E6DFD5] dark:border-[#302923] hover:border-[#1C1917] dark:hover:border-[#D6CFC5]'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}

            {/* Stock & Quantity + Buy Actions */}
            <div className="pt-4 border-t border-[#E6DFD5] dark:border-[#302923] space-y-4">
              <div className="text-xs font-medium">
                {isOutOfStock ? (
                  <span className="text-[#991B1B] dark:text-[#FCA5A5]">Currently out of stock</span>
                ) : (
                  <span className="text-[#57534E] dark:text-[#B5ABA0]">
                    In stock
                    {displayStockQty !== null ? ` · ${displayStockQty} available` : ''}
                  </span>
                )}
              </div>

              <div className="flex items-stretch gap-3">
                <div className="inline-flex items-center border border-[#E6DFD5] dark:border-[#302923] bg-white dark:bg-[#1E1A17] rounded-md">
                  <button
                    type="button"
                    disabled={isOutOfStock || quantity <= 1}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                    className="w-10 h-12 flex items-center justify-center text-[#1C1917] dark:text-[#F3EFE9] disabled:opacity-40"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center text-sm font-medium tabular-nums text-[#1C1917] dark:text-[#F3EFE9]">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    disabled={isOutOfStock}
                    onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                    aria-label="Increase quantity"
                    className="w-10 h-12 flex items-center justify-center text-[#1C1917] dark:text-[#F3EFE9] disabled:opacity-40"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isOutOfStock || adding}
                  onClick={handleAddToCart}
                  className="flex-1 h-12 px-6 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] disabled:bg-[#E6DFD5] dark:disabled:bg-[#302923] disabled:text-[#57534E] dark:disabled:text-[#B5ABA0] transition-colors flex items-center justify-center gap-2"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>{isOutOfStock ? 'Out of Stock' : adding ? 'Adding...' : 'Add to Bag'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
                >
                  <Heart
                    className="w-4 h-4"
                    fill={isWishlisted ? '#C8A47E' : 'none'}
                  />
                  <span>{isWishlisted ? 'Saved to Wishlist' : 'Save to Wishlist'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => toggleCompare(product.id)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
                >
                  <Scale className="w-4 h-4" />
                  <span>{isCompared ? 'In Comparison' : 'Compare Formula'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href).catch(() => null);
                    setCopiedLink(true);
                    showToast('Product link copied');
                    setTimeout(() => setCopiedLink(false), 2000);
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
                >
                  {copiedLink ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Share2 className="w-3.5 h-3.5" />}
                  <span>{copiedLink ? 'Copied' : 'Share'}</span>
                </button>
              </div>
            </div>

            {/* Product Details, Attributes, Ingredients (only if supplied), Usage (only if supplied), Shipping */}
            <div className="pt-4 border-t border-[#E6DFD5] dark:border-[#302923] space-y-5 text-sm">
              <div>
                <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#1C1917] dark:text-[#F3EFE9]">
                  Description
                </h2>
                <div className="mt-2 space-y-2.5 text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
                  {descriptionParagraphs.map((para, i) => (
                    <p key={i}>{para}</p>
                  ))}
                </div>
              </div>

              {product.attributes.filter((a) => a.visible && !a.variation && a.options.length > 0).length > 0 && (
                <div className="pt-4 border-t border-[#E6DFD5] dark:border-[#302923]">
                  <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#1C1917] dark:text-[#F3EFE9]">
                    Specifications
                  </h2>
                  <dl className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs">
                    {product.attributes
                      .filter((a) => a.visible && !a.variation && a.options.length > 0)
                      .map((attr) => (
                        <div key={attr.name} className="flex justify-between gap-2 py-1 border-b border-[#E6DFD5]/60 dark:border-[#302923]/60">
                          <dt className="text-[#57534E] dark:text-[#B5ABA0]">{attr.name}</dt>
                          <dd className="font-medium text-[#1C1917] dark:text-[#F3EFE9] text-right">{attr.options.join(', ')}</dd>
                        </div>
                      ))}
                  </dl>
                </div>
              )}

              {product.ingredients && (
                <div className="pt-4 border-t border-[#E6DFD5] dark:border-[#302923]">
                  <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#1C1917] dark:text-[#F3EFE9]">
                    Ingredients
                  </h2>
                  <p className="mt-2 text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">{product.ingredients}</p>
                </div>
              )}

              {product.usage_instructions && (
                <div className="pt-4 border-t border-[#E6DFD5] dark:border-[#302923]">
                  <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#1C1917] dark:text-[#F3EFE9]">
                    How to Use
                  </h2>
                  <p className="mt-2 text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">{product.usage_instructions}</p>
                </div>
              )}

              <div className="pt-4 border-t border-[#E6DFD5] dark:border-[#302923]">
                <h2 className="font-sans text-xs font-semibold uppercase tracking-wider text-[#1C1917] dark:text-[#F3EFE9]">
                  Shipping &amp; Dispatch
                </h2>
                <p className="mt-2 text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
                  {product.shipping_info ||
                    'Orders are packed in protective recyclable materials and dispatched promptly via tracked courier.'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-[#E6DFD5] dark:border-[#302923]">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-[#57534E] dark:text-[#B5ABA0]">Customer Feedback</p>
              <h2 className="mt-1 font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9]">
                Reviews ({reviews.length})
              </h2>
            </div>

            {reviews.length === 0 ? (
              <p className="text-sm text-[#57534E] dark:text-[#B5ABA0]">
                No published reviews for this formulation yet. Share your experience using the form.
              </p>
            ) : (
              <div className="space-y-4">
                {reviews.map((rev) => (
                  <article
                    key={rev.id}
                    className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-lg p-5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs text-[#57534E] dark:text-[#B5ABA0]">
                      <div className="flex items-center gap-1 text-[#7C5C3E] dark:text-[#C8A47E]">
                        {Array.from({ length: 5 }).map((_, idx) => (
                          <Star
                            key={idx}
                            className="w-3.5 h-3.5"
                            fill={idx < rev.rating ? 'currentColor' : 'none'}
                          />
                        ))}
                      </div>
                      <span>{formatDateShort(rev.date_created)}</span>
                    </div>
                    <p className="text-sm text-[#1C1917] dark:text-[#F3EFE9] leading-relaxed">{rev.review}</p>
                    <p className="text-xs font-medium text-[#57534E] dark:text-[#B5ABA0]">
                      {rev.reviewer} {rev.verified ? '· Verified Purchase' : ''}
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5">
            <form
              onSubmit={handleReviewSubmit}
              className="bg-[#F3EFE9]/70 dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-lg p-6 space-y-4"
            >
              <h3 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Write a Review</h3>
              {reviewNotice && (
                <div role="status" className="bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] text-xs p-3 rounded-md">
                  {reviewNotice}
                </div>
              )}
              {reviewError && (
                <div role="alert" className="bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs p-3 rounded-md">
                  {reviewError}
                </div>
              )}
              <div className="space-y-1">
                <span className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0]">Rating</span>
                <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} stars`}
                      aria-pressed={rating === n}
                      className="p-1 text-[#7C5C3E] dark:text-[#C8A47E]"
                    >
                      <Star className="w-5 h-5" fill={n <= rating ? 'currentColor' : 'none'} />
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="review-name" className="sr-only">
                    Your name
                  </label>
                  <input
                    id="review-name"
                    type="text"
                    required
                    value={reviewerName}
                    onChange={(e) => setReviewerName(e.target.value)}
                    placeholder="Your name"
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded-md px-3 py-2 text-sm text-[#1C1917] dark:text-[#F3EFE9] placeholder:text-[#57534E] dark:placeholder:text-[#B5ABA0]"
                  />
                </div>
                <div>
                  <label htmlFor="review-email" className="sr-only">
                    Your email
                  </label>
                  <input
                    id="review-email"
                    type="email"
                    required
                    value={reviewerEmail}
                    onChange={(e) => setReviewerEmail(e.target.value)}
                    placeholder="Your email"
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded-md px-3 py-2 text-sm text-[#1C1917] dark:text-[#F3EFE9] placeholder:text-[#57534E] dark:placeholder:text-[#B5ABA0]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="review-text" className="sr-only">
                  Your review
                </label>
                <textarea
                  id="review-text"
                  required
                  rows={4}
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share your thoughts on texture, hydration, and results..."
                  className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] rounded-md px-3 py-2 text-sm text-[#1C1917] dark:text-[#F3EFE9] placeholder:text-[#57534E] dark:placeholder:text-[#B5ABA0]"
                />
              </div>

              <button
                type="submit"
                disabled={submittingReview}
                className="w-full py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] transition-colors disabled:opacity-60"
              >
                {submittingReview ? 'Submitting...' : 'Submit Review'}
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12 border-t border-[#E6DFD5] dark:border-[#302923]">
          <h2 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9] mb-8">Pairs Well With</h2>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-8">
            {related.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
        </section>
      )}

      {/* Mobile Sticky Purchase Bar (<= 15% viewport height) */}
      <div className="fixed bottom-0 inset-x-0 z-30 md:hidden bg-[#FAF8F5]/95 dark:bg-[#141210]/95 backdrop-blur-md border-t border-[#E6DFD5] dark:border-[#302923] px-4 py-2.5 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-[#1C1917] dark:text-[#F3EFE9] truncate">{product.name}</p>
          <p className="text-sm font-semibold text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">
            {formatPrice(displayPrice)}
          </p>
        </div>
        <button
          type="button"
          disabled={isOutOfStock || adding}
          onClick={handleAddToCart}
          className="px-5 py-2.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md whitespace-nowrap shrink-0"
        >
          {isOutOfStock ? 'Sold Out' : adding ? 'Adding...' : 'Add to Bag'}
        </button>
      </div>
    </div>
  );
}
