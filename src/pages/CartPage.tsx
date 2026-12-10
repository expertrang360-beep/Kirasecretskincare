import { useEffect, useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { formatMoney } from '../lib/format';
import { applyPageSeo } from '../lib/seo';

export function CartPage() {
  const {
    cart,
    updateCartQuantity,
    applyCoupon,
    removeCoupon,
    selectShippingRate,
    updateCartShippingAddress,
    navigate,
    showToast,
  } = useStore();
  const [couponCode, setCouponCode] = useState('');
  const [shipCountry, setShipCountry] = useState('NG');
  const [shipState, setShipState] = useState('');
  const [estimatingShipping, setEstimatingShipping] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    applyPageSeo({
      title: 'Shopping Bag – Kira Secret Skincare',
      description: 'Review your Kira Secret Skincare shopping bag, apply coupons, and proceed to checkout.',
      canonicalPath: '/cart',
      noIndex: true,
    });
  }, []);

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setBusy(true);
    try {
      await applyCoupon(couponCode.trim());
      setCouponCode('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to apply coupon');
    } finally {
      setBusy(false);
    }
  };

  const handleEstimateShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    setEstimatingShipping(true);
    try {
      await updateCartShippingAddress({ country: shipCountry, state: shipState });
      showToast('Delivery rates updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to estimate shipping');
    } finally {
      setEstimatingShipping(false);
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DFD5] pb-6">
        <h1 className="font-display text-4xl text-[#1C1917]">Shopping Bag</h1>
        <p className="mt-1 text-sm text-[#57534E] tabular-nums">
          {cart.item_count} {cart.item_count === 1 ? 'item' : 'items'}
        </p>
      </div>

      {cart.items.length === 0 ? (
        <div className="py-20 text-center">
          <p className="font-display text-2xl text-[#1C1917]">Your shopping bag is currently empty</p>
          <p className="mt-2 text-sm text-[#57534E]">
            Discover our botanical serums, barrier creams, and cleansers.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-6 px-6 py-3 bg-[#1C1917] text-[#FAF8F5] text-sm font-medium rounded-md"
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 divide-y divide-[#E6DFD5]">
            {cart.items.map((item) => (
              <div key={item.key} className="py-6 flex gap-5">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-lg overflow-hidden bg-[#F3EFE9] shrink-0">
                  <SmartImage src={item.image} alt={item.name} />
                </div>
                <div className="flex-1 min-w-0 flex flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <a
                        href={`/product/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/product/${item.slug}`);
                        }}
                        className="text-base font-medium text-[#1C1917] hover:text-[#7C5C3E]"
                      >
                        {item.name}
                      </a>
                      {item.variation.length > 0 && (
                        <p className="mt-1 text-xs text-[#57534E]">
                          {item.variation.map((v) => `${v.attribute}: ${v.value}`).join(' · ')}
                        </p>
                      )}
                      {item.sku && (
                        <p className="mt-0.5 text-xs text-[#57534E] tabular-nums">SKU: {item.sku}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.key, 0)}
                      aria-label={`Remove ${item.name}`}
                      className="text-[#57534E] hover:text-[#991B1B] p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="mt-4 flex items-center justify-between">
                    <div className="inline-flex items-center border border-[#E6DFD5] bg-white rounded-md">
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-9 h-9 flex items-center justify-center"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-xs font-medium tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="w-9 h-9 flex items-center justify-center"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="text-base font-semibold text-[#1C1917] tabular-nums">
                      {formatMoney(item.line_total, cart.currency.symbol, cart.currency.code)}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <aside className="lg:col-span-4 bg-[#F3EFE9]/70 border border-[#E6DFD5] rounded-xl p-6 space-y-5">
            <h2 className="font-display text-2xl text-[#1C1917]">Order Summary</h2>

            <form onSubmit={handleCoupon} className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Coupon code"
                className="flex-1 bg-white border border-[#E6DFD5] rounded-md px-3 py-2 text-xs text-[#1C1917]"
              />
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 border border-[#1C1917] text-[#1C1917] text-xs font-medium rounded-md hover:bg-[#1C1917] hover:text-[#FAF8F5] transition-colors"
              >
                Apply
              </button>
            </form>

            {cart.coupons.length > 0 && (
              <div className="space-y-1.5">
                {cart.coupons.map((c) => (
                  <div key={c.code} className="flex justify-between text-xs text-[#7C5C3E]">
                    <span>
                      {c.code} (-{formatMoney(c.discount_amount, cart.currency.symbol, cart.currency.code)})
                    </span>
                    <button type="button" onClick={() => removeCoupon(c.code)} className="underline">
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleEstimateShipping} className="space-y-2.5 pt-3 border-t border-[#E6DFD5]">
              <p className="text-xs font-medium uppercase tracking-wide text-[#57534E]">
                Estimate Shipping
              </p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Shipping country"
                  value={shipCountry}
                  onChange={(e) => setShipCountry(e.target.value)}
                  className="bg-white border border-[#E6DFD5] rounded-md px-2.5 py-2 text-xs text-[#1C1917]"
                >
                  <option value="NG">Nigeria</option>
                  <option value="GB">United Kingdom</option>
                  <option value="CM">Cameroon</option>
                  <option value="US">United States</option>
                  <option value="CA">Canada</option>
                  <option value="GH">Ghana</option>
                </select>
                <input
                  type="text"
                  value={shipState}
                  onChange={(e) => setShipState(e.target.value)}
                  placeholder="State / Region (e.g. Lagos)"
                  className="bg-white border border-[#E6DFD5] rounded-md px-2.5 py-2 text-xs text-[#1C1917]"
                />
              </div>
              <button
                type="submit"
                disabled={estimatingShipping}
                className="w-full py-2 border border-[#E6DFD5] bg-white hover:border-[#1C1917] text-xs font-medium text-[#1C1917] rounded-md transition-colors"
              >
                {estimatingShipping ? 'Calculating...' : 'Update Delivery Rates'}
              </button>
            </form>

            {cart.shipping_rates.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[#E6DFD5]">
                <p className="text-xs font-medium uppercase tracking-wide text-[#57534E]">
                  Delivery Options
                </p>
                {cart.shipping_rates.map((rate) => (
                  <label
                    key={rate.rate_id}
                    className="flex items-start justify-between gap-2 text-xs text-[#1C1917] cursor-pointer"
                  >
                    <span className="flex items-start gap-2">
                      <input
                        type="radio"
                        name="shipping-rate"
                        checked={rate.selected}
                        onChange={() => selectShippingRate(rate.rate_id)}
                        className="mt-0.5 accent-[#1C1917]"
                      />
                      <span>
                        <span className="font-medium block">{rate.name}</span>
                        {rate.description && (
                          <span className="text-[#57534E]">{rate.description}</span>
                        )}
                      </span>
                    </span>
                    <span className="tabular-nums font-medium">
                      {formatMoney(rate.price, cart.currency.symbol, cart.currency.code)}
                    </span>
                  </label>
                ))}
              </div>
            )}

            <div className="space-y-2 pt-3 border-t border-[#E6DFD5] text-sm">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  {formatMoney(cart.totals.subtotal, cart.currency.symbol, cart.currency.code)}
                </span>
              </div>
              {Number(cart.totals.discount_total) > 0 && (
                <div className="flex justify-between text-[#7C5C3E]">
                  <span>Discount</span>
                  <span className="tabular-nums">
                    -{formatMoney(cart.totals.discount_total, cart.currency.symbol, cart.currency.code)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#57534E]">
                <span>Shipping</span>
                <span className="tabular-nums">
                  {formatMoney(cart.totals.shipping_total, cart.currency.symbol, cart.currency.code)}
                </span>
              </div>
              {Number(cart.totals.tax_total) > 0 && (
                <div className="flex justify-between text-[#57534E]">
                  <span>Tax</span>
                  <span className="tabular-nums">
                    {formatMoney(cart.totals.tax_total, cart.currency.symbol, cart.currency.code)}
                  </span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-base text-[#1C1917] pt-3 border-t border-[#E6DFD5]">
                <span>Total</span>
                <span className="tabular-nums">
                  {formatMoney(cart.totals.total, cart.currency.symbol, cart.currency.code)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => navigate('/checkout')}
              className="w-full py-3.5 bg-[#1C1917] text-[#FAF8F5] text-sm font-medium rounded-md hover:bg-[#332E2A] transition-colors"
            >
              Proceed to Checkout
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
