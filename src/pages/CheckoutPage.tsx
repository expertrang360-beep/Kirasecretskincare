import { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/apiClient';
import { formatMoney, formatOrderStatus } from '../lib/format';
import { applyPageSeo } from '../lib/seo';
import type { OrderRecord, PaymentGatewayInfo } from '../types/commerce';

export function CheckoutPage({ verifyMode = false }: { verifyMode?: boolean }) {
  const {
    cart,
    customer,
    selectShippingRate,
    updateCartShippingAddress,
    applyCoupon,
    refreshCart,
    navigate,
    showToast,
    currency,
    formatPrice,
  } = useStore();

  const [gateways, setGateways] = useState<PaymentGatewayInfo[]>([]);
  const [selectedGateway, setSelectedGateway] = useState('nomba');
  const [couponCode, setCouponCode] = useState('');

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address1, setAddress1] = useState('');
  const [address2, setAddress2] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [country, setCountry] = useState('NG');
  const [shipDifferent, setShipDifferent] = useState(false);
  const [shipAddress1, setShipAddress1] = useState('');
  const [shipCity, setShipCity] = useState('');
  const [shipState, setShipState] = useState('');
  const [customerNote, setCustomerNote] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdOrder, setCreatedOrder] = useState<OrderRecord | null>(null);
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null);

  // Payment verification state when returning from Nomba
  const [verifyState, setVerifyState] = useState<{
    loading: boolean;
    verified?: boolean;
    message?: string;
  }>({ loading: verifyMode });

  useEffect(() => {
    applyPageSeo({
      title: verifyMode ? 'Payment Verification – Kira Secret Skincare' : 'Checkout – Kira Secret Skincare',
      description: 'Complete your order securely with Kira Secret Skincare.',
      canonicalPath: verifyMode ? '/checkout/verify' : '/checkout',
      noIndex: true,
    });
  }, [verifyMode]);

  useEffect(() => {
    if (customer) {
      setFirstName((v) => v || customer.first_name || customer.billing.first_name);
      setLastName((v) => v || customer.last_name || customer.billing.last_name);
      setEmail((v) => v || customer.email || customer.billing.email || '');
      setPhone((v) => v || customer.billing.phone || '');
      setAddress1((v) => v || customer.billing.address_1 || '');
      setCity((v) => v || customer.billing.city || '');
      setStateName((v) => v || customer.billing.state || '');
    }
  }, [customer]);

  useEffect(() => {
    apiRequest<{ gateways: PaymentGatewayInfo[] }>('/api/payment/gateways')
      .then((res) => {
        setGateways(res.gateways || []);
        const preferred =
          res.gateways?.find((g) => g.configured) || res.gateways?.[0];
        if (preferred?.id) {
          setSelectedGateway(preferred.id);
        }
      })
      .catch(() => null);
  }, []);

  const syncShippingRates = async () => {
    const targetCountry = country || 'NG';
    const targetState = shipDifferent ? shipState || stateName : stateName;
    const targetCity = shipDifferent ? shipCity || city : city;
    if (!targetState.trim() && !targetCity.trim()) return;
    await updateCartShippingAddress({
      country: targetCountry,
      state: targetState,
      city: targetCity,
      address_1: shipDifferent ? shipAddress1 || address1 : address1,
    }).catch(() => null);
  };

  useEffect(() => {
    if (!verifyMode) return;
    const params = new URLSearchParams(window.location.search);
    const orderId = Number(params.get('orderId') || 0);
    const orderReference = params.get('orderReference') || params.get('reference') || '';

    if (!orderId || !orderReference) {
      setVerifyState({
        loading: false,
        verified: false,
        message: 'Missing order verification reference. Orders are never marked paid without server verification.',
      });
      return;
    }

    apiRequest<{ verified: boolean; status: string; message: string }>('/api/payment/nomba/verify', {
      method: 'POST',
      body: { orderId, orderReference },
    })
      .then((res) => {
        setVerifyState({
          loading: false,
          verified: res.verified,
          message: res.message,
        });
      })
      .catch((err) => {
        setVerifyState({
          loading: false,
          verified: false,
          message: err instanceof Error ? err.message : 'Unable to verify payment.',
        });
      });
  }, [verifyMode]);

  if (verifyMode) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-5">
        {verifyState.loading ? (
          <p className="text-sm text-[#57534E] dark:text-[#B5ABA0]">Verifying transaction status with Nomba...</p>
        ) : (
          <>
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#F3EFE9] dark:bg-[#1E1A17] text-[#1C1917] dark:text-[#F3EFE9]">
              {verifyState.verified ? (
                <CheckCircle2 className="w-6 h-6 text-[#166534] dark:text-[#4ADE80]" />
              ) : (
                <AlertCircle className="w-6 h-6 text-[#991B1B] dark:text-[#FCA5A5]" />
              )}
            </div>
            <h1 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9]">
              {verifyState.verified ? 'Payment Confirmed' : 'Payment Verification Pending'}
            </h1>
            <p className="text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">{verifyState.message}</p>
            <div className="pt-4 flex justify-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/my-account/orders')}
                className="px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm rounded-md"
              >
                View Orders
              </button>
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="px-6 py-3 border border-[#E6DFD5] dark:border-[#302923] text-[#1C1917] dark:text-[#F3EFE9] text-sm rounded-md"
              >
                Continue Shopping
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPaymentMessage(null);
    setSubmitting(true);

    try {
      const res = await apiRequest<{ order: OrderRecord }>('/api/checkout', {
        method: 'POST',
        body: {
          billing: {
            first_name: firstName,
            last_name: lastName,
            email,
            phone,
            address_1: address1,
            address_2: address2,
            city,
            state: stateName,
            country,
          },
          shipping: shipDifferent
            ? {
                first_name: firstName,
                last_name: lastName,
                address_1: shipAddress1 || address1,
                city: shipCity || city,
                state: shipState || stateName,
                country,
              }
            : undefined,
          shipToDifferentAddress: shipDifferent,
          customerNote,
          paymentMethod: selectedGateway,
        },
      });

      setCreatedOrder(res.order);
      await refreshCart();

      // Initiate Nomba payment via protected server-side endpoint
      if (selectedGateway.toLowerCase().includes('nomba')) {
        try {
          const nomba = await apiRequest<{ checkoutLink: string; orderReference: string }>(
            '/api/payment/nomba/initiate',
            {
              method: 'POST',
              body: { orderId: res.order.id, email },
            }
          );
          window.location.assign(nomba.checkoutLink);
          return;
        } catch (payErr) {
          setPaymentMessage(
            payErr instanceof Error
              ? payErr.message
              : 'Payment gateway requires configuration before charging.'
          );
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete checkout.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdOrder) {
    const matchedGateway = gateways.find((g) => g.id === createdOrder.payment_method);
    return (
      <div className="max-w-2xl mx-auto px-4 py-14 space-y-6">
        <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-4 border-b border-[#E6DFD5] dark:border-[#302923] pb-5">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0]">Order Confirmed</p>
              <h1 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">
                Order #{createdOrder.number}
              </h1>
            </div>
            <span className="text-xs font-medium text-[#7C5C3E] dark:text-[#C8A47E]">
              {formatOrderStatus(createdOrder.status)}
            </span>
          </div>

          {matchedGateway && (
            <div className="bg-[#F3EFE9]/70 dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#302923] rounded-lg p-4 text-xs text-[#1C1917] dark:text-[#F3EFE9] leading-relaxed space-y-1.5">
              <p className="font-semibold">Payment Method: {matchedGateway.title}</p>
              {matchedGateway.description && (
                <p className="text-[#57534E] dark:text-[#B5ABA0]">{matchedGateway.description}</p>
              )}
              <p className="text-[#57534E] dark:text-[#B5ABA0]">
                Reference your order number <strong>#{createdOrder.number}</strong> when completing payment or contacting concierge support.
              </p>
            </div>
          )}

          {paymentMessage && (
            <div className="bg-[#F3EFE9] dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#302923] rounded-lg p-4 text-xs text-[#1C1917] dark:text-[#F3EFE9] leading-relaxed flex gap-3">
              <AlertCircle className="w-4 h-4 text-[#7C5C3E] dark:text-[#C8A47E] shrink-0 mt-0.5" />
              <div>
                <p className="font-medium">Online Payment Pending</p>
                <p className="mt-1 text-[#57534E] dark:text-[#B5ABA0]">{paymentMessage}</p>
                <p className="mt-1 text-[#57534E] dark:text-[#B5ABA0]">
                  Your order has been saved with status <strong>{formatOrderStatus(createdOrder.status)}</strong>.
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2 text-sm text-[#1C1917] dark:text-[#F3EFE9]">
            {createdOrder.line_items.map((item) => (
              <div key={item.id} className="flex justify-between gap-4">
                <span>
                  {item.name} × {item.quantity}
                </span>
                <span className="tabular-nums font-medium shrink-0">
                  {formatMoney(item.total, createdOrder.currency_symbol, createdOrder.currency)}
                </span>
              </div>
            ))}
            {Number(createdOrder.shipping_total) > 0 && (
              <div className="flex justify-between text-[#57534E] dark:text-[#B5ABA0] pt-2 border-t border-[#E6DFD5]/60 dark:border-[#302923]/60">
                <span>Shipping</span>
                <span className="tabular-nums">
                  {formatMoney(createdOrder.shipping_total, createdOrder.currency_symbol, createdOrder.currency)}
                </span>
              </div>
            )}
            <div className="pt-3 border-t border-[#E6DFD5] dark:border-[#302923] flex justify-between font-semibold text-base">
              <span>Order Total</span>
              <span className="tabular-nums">
                {formatMoney(createdOrder.total, createdOrder.currency_symbol, createdOrder.currency)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-[#E6DFD5] dark:border-[#302923] text-xs text-[#57534E] dark:text-[#B5ABA0]">
            <div>
              <p className="uppercase tracking-wider font-semibold text-[#1C1917] dark:text-[#F3EFE9] mb-1">Billing</p>
              <p>
                {createdOrder.billing.first_name} {createdOrder.billing.last_name}
              </p>
              <p>{createdOrder.billing.email}</p>
              <p>{createdOrder.billing.phone}</p>
            </div>
            <div>
              <p className="uppercase tracking-wider font-semibold text-[#1C1917] dark:text-[#F3EFE9] mb-1">Delivery</p>
              <p>{createdOrder.shipping.address_1}</p>
              <p>
                {createdOrder.shipping.city}, {createdOrder.shipping.state}
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm font-medium rounded-md"
            >
              Continue Shopping
            </button>
            <button
              type="button"
              onClick={() => navigate(customer ? '/my-account/orders' : '/track-order')}
              className="px-6 py-3 border border-[#E6DFD5] dark:border-[#302923] text-[#1C1917] dark:text-[#F3EFE9] text-sm font-medium rounded-md hover:border-[#1C1917] dark:hover:border-[#D6CFC5]"
            >
              Track Order Status
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="border-b border-[#E6DFD5] dark:border-[#302923] pb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9]">Checkout</h1>
          <p className="mt-1 text-sm text-[#57534E] dark:text-[#B5ABA0]">
            {customer
              ? `Signed in as ${customer.first_name} ${customer.last_name} (${customer.email})`
              : 'Checking out as guest · Have an account? '}
            {!customer && (
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="underline text-[#1C1917] dark:text-[#F3EFE9]"
              >
                Sign in
              </button>
            )}
          </p>
        </div>
      </div>

      {cart.items.length === 0 ? (
        <div className="py-16 text-center">
          <p className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Your shopping bag is empty</p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-5 px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm rounded-md"
          >
            Browse Skincare
          </button>
        </div>
      ) : (
        <form onSubmit={handleCheckoutSubmit} className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-8">
            {error && (
              <div className="bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-sm p-4 rounded-md">
                {error}
              </div>
            )}

            <section className="space-y-4">
              <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Contact &amp; Billing Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">First Name *</label>
                  <input
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">Last Name *</label>
                  <input
                    type="text"
                    required
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">Email Address *</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">Street Address *</label>
                <input
                  type="text"
                  required
                  value={address1}
                  onChange={(e) => setAddress1(e.target.value)}
                  className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                  Apartment, Suite, or Landmark (Optional)
                </label>
                <input
                  type="text"
                  value={address2}
                  onChange={(e) => setAddress2(e.target.value)}
                  className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    onBlur={syncShippingRates}
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">State / Region *</label>
                  <input
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    onBlur={syncShippingRates}
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">Country</label>
                  <select
                    aria-label="Country"
                    value={country}
                    onChange={(e) => {
                      const nextCountry = e.target.value;
                      setCountry(nextCountry);
                      updateCartShippingAddress({
                        country: nextCountry,
                        state: shipDifferent ? shipState || stateName : stateName,
                        city: shipDifferent ? shipCity || city : city,
                      }).catch(() => null);
                    }}
                    className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  >
                    <option value="NG">Nigeria</option>
                    <option value="GB">United Kingdom</option>
                    <option value="CM">Cameroon</option>
                    <option value="US">United States</option>
                    <option value="CA">Canada</option>
                    <option value="GH">Ghana</option>
                  </select>
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[#1C1917] dark:text-[#F3EFE9] pt-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={shipDifferent}
                  onChange={(e) => setShipDifferent(e.target.checked)}
                  className="accent-[#1C1917] dark:accent-[#C8A47E]"
                />
                <span>Deliver to a different shipping address</span>
              </label>

              {shipDifferent && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
                  <input
                    type="text"
                    value={shipAddress1}
                    onChange={(e) => setShipAddress1(e.target.value)}
                    placeholder="Shipping street address"
                    className="sm:col-span-3 bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={shipCity}
                    onChange={(e) => setShipCity(e.target.value)}
                    placeholder="Shipping city"
                    className="bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    value={shipState}
                    onChange={(e) => setShipState(e.target.value)}
                    placeholder="Shipping state"
                    className="bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                  Delivery Notes (Optional)
                </label>
                <textarea
                  rows={2}
                  value={customerNote}
                  onChange={(e) => setCustomerNote(e.target.value)}
                  placeholder="Instructions for the courier..."
                  className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
                />
              </div>
            </section>

            {/* Payment Gateways */}
            <section className="space-y-4 pt-6 border-t border-[#E6DFD5] dark:border-[#302923]">
              <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Payment Method</h2>
              <div className="space-y-3">
                {gateways.map((gw) => (
                  <label
                    key={gw.id}
                    className={`block border rounded-lg p-4 cursor-pointer transition-colors ${
                      selectedGateway === gw.id
                        ? 'border-[#1C1917] bg-white dark:border-[#C8A47E] dark:bg-[#1E1A17]'
                        : 'border-[#E6DFD5] bg-[#F3EFE9]/40 dark:border-[#302923] dark:bg-[#1E1A17]/50'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="payment-method"
                        value={gw.id}
                        checked={selectedGateway === gw.id}
                        onChange={() => setSelectedGateway(gw.id)}
                        className="mt-1 accent-[#1C1917] dark:accent-[#C8A47E]"
                      />
                      <div className="space-y-1">
                        <span className="text-sm font-medium text-[#1C1917] dark:text-[#F3EFE9] block">{gw.title}</span>
                        <span className="text-xs text-[#57534E] dark:text-[#B5ABA0] block">{gw.description}</span>
                        {gw.configurationNotes && (
                          <span className="text-xs text-[#7C5C3E] dark:text-[#C8A47E] block">
                            {gw.configurationNotes}
                          </span>
                        )}
                      </div>
                    </div>
                  </label>
                ))}
              </div>
            </section>
          </div>

          {/* Right: Order Summary */}
          <aside className="lg:col-span-5 bg-[#F3EFE9]/70 dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 space-y-5 h-fit lg:sticky lg:top-24">
            <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Order Summary</h2>

            <ul className="divide-y divide-[#E6DFD5] dark:divide-[#302923] text-sm">
              {cart.items.map((item) => (
                <li key={item.key} className="py-3 flex justify-between gap-4">
                  <div>
                    <p className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">
                      {item.name} × {item.quantity}
                    </p>
                    {item.variation.length > 0 && (
                      <p className="text-xs text-[#57534E] dark:text-[#B5ABA0]">
                        {item.variation.map((v) => v.value).join(' · ')}
                      </p>
                    )}
                  </div>
                  <span className="tabular-nums font-medium text-[#1C1917] dark:text-[#F3EFE9]">
                    {formatPrice(item.line_total)}
                  </span>
                </li>
              ))}
            </ul>

            <div className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Coupon code"
                className="flex-1 bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-xs"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!couponCode.trim()) return;
                  try {
                    await applyCoupon(couponCode.trim());
                    setCouponCode('');
                  } catch (err) {
                    showToast(err instanceof Error ? err.message : 'Invalid coupon');
                  }
                }}
                className="px-4 py-2 border border-[#1C1917] dark:border-[#D6CFC5] text-[#1C1917] dark:text-[#F3EFE9] text-xs font-medium rounded-md"
              >
                Apply
              </button>
            </div>

            {cart.shipping_rates.length > 0 && (
              <div className="space-y-2 pt-3 border-t border-[#E6DFD5] dark:border-[#302923]">
                <p className="text-xs font-medium uppercase tracking-wide text-[#57534E] dark:text-[#B5ABA0]">
                  Shipping Method
                </p>
                {cart.shipping_rates.map((rate) => (
                  <label key={rate.rate_id} className="flex justify-between text-xs cursor-pointer text-[#1C1917] dark:text-[#F3EFE9]">
                    <span className="flex items-center gap-2">
                      <input
                        type="radio"
                        name="checkout-shipping"
                        checked={rate.selected}
                        onChange={() => selectShippingRate(rate.rate_id)}
                        className="accent-[#1C1917] dark:accent-[#C8A47E]"
                      />
                      <span>{rate.name}</span>
                    </span>
                    <span className="tabular-nums font-medium">
                      {formatPrice(rate.price)}
                    </span>
                  </label>
                ))}
              </div>
            )}

            <div className="space-y-1.5 pt-3 border-t border-[#E6DFD5] dark:border-[#302923] text-sm">
              <div className="flex justify-between text-[#57534E] dark:text-[#B5ABA0]">
                <span>Subtotal</span>
                <span className="tabular-nums">
                  {formatPrice(cart.totals.subtotal)}
                </span>
              </div>
              {Number(cart.totals.discount_total) > 0 && (
                <div className="flex justify-between text-[#7C5C3E] dark:text-[#C8A47E]">
                  <span>Discount</span>
                  <span className="tabular-nums">
                    -{formatPrice(cart.totals.discount_total)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#57534E] dark:text-[#B5ABA0]">
                <span>Shipping</span>
                <span className="tabular-nums">
                  {formatPrice(cart.totals.shipping_total)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-base text-[#1C1917] dark:text-[#F3EFE9] pt-3 border-t border-[#E6DFD5] dark:border-[#302923]">
                <span>Total</span>
                <span className="tabular-nums">
                  {formatPrice(cart.totals.total)}
                </span>
              </div>
              {currency !== 'NGN' && (
                <div className="p-3 bg-[#F5EFE6] dark:bg-[#2A241F] rounded-lg text-xs space-y-1 text-[#7C5C3E] dark:text-[#C8A47E]">
                  <div className="flex justify-between font-medium">
                    <span>Store Settlement</span>
                    <span>{formatPrice(cart.totals.total, 'NGN')}</span>
                  </div>
                  <p className="text-[11px] opacity-90 leading-relaxed">
                    Estimated in {currency}. Your payment gateway processes this transaction in Nigerian Naira ({formatPrice(cart.totals.total, 'NGN')}) at live bank rates.
                  </p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] transition-colors flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>{submitting ? 'Creating Order...' : 'Place Order'}</span>
            </button>
          </aside>
        </form>
      )}
    </div>
  );
}
