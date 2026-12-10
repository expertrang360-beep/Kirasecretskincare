import { useEffect, useState } from 'react';
import { ArrowLeft, Heart, LogOut, Package, Search, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/apiClient';
import { formatDateShort, formatMoney, formatOrderStatus } from '../lib/format';
import { applyPageSeo } from '../lib/seo';
import type { OrderRecord } from '../types/commerce';

export function MyAccountPage() {
  const { customer, authLoading, wishlistIds, logoutCustomer, refreshSession, navigate, showToast } =
    useStore();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [address1, setAddress1] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postcode, setPostcode] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    applyPageSeo({
      title: 'My Account – Kira Secret Skincare',
      description: 'Manage your Kira Secret Skincare profile, addresses, and saved preferences.',
      canonicalPath: '/my-account',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    if (customer) {
      setFirstName(customer.first_name || '');
      setLastName(customer.last_name || '');
      setPhone(customer.billing?.phone || '');
      setAddress1(customer.billing?.address_1 || '');
      setCity(customer.billing?.city || '');
      setStateName(customer.billing?.state || '');
      setPostcode(customer.billing?.postcode || '');
    }
  }, [customer]);

  if (authLoading) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-sm text-[#57534E] dark:text-[#B5ABA0]">Loading account...</div>;
  }

  if (!customer) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9]">Sign in to Your Account</h1>
        <p className="text-sm text-[#57534E] dark:text-[#B5ABA0]">
          Access your saved shipping details, wishlist, and WooCommerce order history.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm rounded-md"
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => navigate('/register')}
            className="px-6 py-3 border border-[#E6DFD5] dark:border-[#302923] text-[#1C1917] dark:text-[#F3EFE9] text-sm rounded-md"
          >
            Register
          </button>
        </div>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/account/profile', {
        method: 'PUT',
        body: {
          first_name: firstName,
          last_name: lastName,
          billing: {
            first_name: firstName,
            last_name: lastName,
            phone,
            address_1: address1,
            city,
            state: stateName,
            postcode,
          },
          shipping: {
            first_name: firstName,
            last_name: lastName,
            address_1: address1,
            city,
            state: stateName,
            postcode,
          },
        },
      });
      await refreshSession();
      showToast('Account profile updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DFD5] dark:border-[#302923] pb-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0]">Account Overview</p>
          <h1 className="mt-1 font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9]">
            {customer.first_name} {customer.last_name}
          </h1>
          <p className="text-sm text-[#57534E] dark:text-[#B5ABA0]">{customer.email}</p>
        </div>

        <button
          type="button"
          onClick={async () => {
            await logoutCustomer();
            navigate('/');
          }}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#E6DFD5] dark:border-[#302923] rounded-md text-xs font-medium text-[#1C1917] dark:text-[#F3EFE9] hover:bg-[#F3EFE9] dark:hover:bg-[#1E1A17]"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-12 gap-8">
        <nav aria-label="Account navigation" className="md:col-span-4 space-y-2">
          <button
            type="button"
            onClick={() => navigate('/my-account')}
            className="w-full flex items-center gap-3 px-4 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] rounded-md text-sm font-medium"
          >
            <User className="w-4 h-4" />
            <span>Profile &amp; Addresses</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/my-account/orders')}
            className="w-full flex items-center gap-3 px-4 py-3 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] text-[#1C1917] dark:text-[#F3EFE9] rounded-md text-sm font-medium hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B]"
          >
            <Package className="w-4 h-4" />
            <span>Order History</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/wishlist')}
            className="w-full flex items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] text-[#1C1917] dark:text-[#F3EFE9] rounded-md text-sm font-medium hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B]"
          >
            <span className="flex items-center gap-3">
              <Heart className="w-4 h-4" />
              <span>Saved Wishlist</span>
            </span>
            <span className="text-xs text-[#57534E] dark:text-[#B5ABA0] tabular-nums">{wishlistIds.length}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/track-order')}
            className="w-full flex items-center gap-3 px-4 py-3 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] text-[#1C1917] dark:text-[#F3EFE9] rounded-md text-sm font-medium hover:bg-[#F3EFE9] dark:hover:bg-[#241F1B]"
          >
            <Search className="w-4 h-4" />
            <span>Track Order by Number</span>
          </button>
        </nav>

        <form
          onSubmit={handleSave}
          className="md:col-span-8 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 space-y-5"
        >
          <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Billing &amp; Shipping Details</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="acc-first-name" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                First Name
              </label>
              <input
                id="acc-first-name"
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="acc-last-name" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                Last Name
              </label>
              <input
                id="acc-last-name"
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="acc-phone" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                Phone Number
              </label>
              <input
                id="acc-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="acc-address1" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                Street Address
              </label>
              <input
                id="acc-address1"
                type="text"
                value={address1}
                onChange={(e) => setAddress1(e.target.value)}
                className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="acc-city" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                City
              </label>
              <input
                id="acc-city"
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label htmlFor="acc-state" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                State
              </label>
              <input
                id="acc-state"
                type="text"
                value={stateName}
                onChange={(e) => setStateName(e.target.value)}
                className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="acc-postcode" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
                Postal Code
              </label>
              <input
                id="acc-postcode"
                type="text"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value)}
                className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3 py-2 text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </div>
    </div>
  );
}

export function OrderHistoryPage() {
  const { customer, authLoading, navigate } = useStore();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    applyPageSeo({
      title: 'Order History – Kira Secret Skincare',
      description: 'View your past and current Kira Secret Skincare orders.',
      canonicalPath: '/my-account/orders',
      noIndex: true,
    });
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!customer) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiRequest<{ orders: OrderRecord[] }>('/api/account/orders')
      .then((res) => {
        if (!cancelled) setOrders(res.orders || []);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load orders');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [customer, authLoading]);

  if (authLoading || loading) {
    return <div className="max-w-4xl mx-auto px-4 py-16 text-sm text-[#57534E] dark:text-[#B5ABA0]">Loading orders...</div>;
  }

  if (!customer) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9]">Sign In Required</h1>
        <p className="text-sm text-[#57534E] dark:text-[#B5ABA0]">Please sign in to view your historical WooCommerce orders.</p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm rounded-md"
        >
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="flex items-center justify-between border-b border-[#E6DFD5] dark:border-[#302923] pb-6">
        <h1 className="font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9]">Order History</h1>
        <button
          type="button"
          onClick={() => navigate('/my-account')}
          className="text-xs underline text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
        >
          Back to Account
        </button>
      </div>

      {error ? (
        <div role="alert" className="mt-6 bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-sm p-4 rounded-md">
          {error}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-10 bg-[#F3EFE9]/60 dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-lg p-10 text-center">
          <p className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">No orders found</p>
          <p className="mt-2 text-sm text-[#57534E] dark:text-[#B5ABA0]">Orders placed with your account will appear here.</p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-5 px-5 py-2.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs rounded-md"
          >
            Shop Now
          </button>
        </div>
      ) : (
        <div className="mt-8 overflow-x-auto bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl">
          <table className="w-full text-left text-sm text-[#1C1917] dark:text-[#F3EFE9]">
            <thead className="border-b border-[#E6DFD5] dark:border-[#302923] text-xs uppercase text-[#57534E] dark:text-[#B5ABA0]">
              <tr>
                <th className="py-3.5 px-5">Order</th>
                <th className="py-3.5 px-5">Date</th>
                <th className="py-3.5 px-5">Status</th>
                <th className="py-3.5 px-5">Total</th>
                <th className="py-3.5 px-5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6DFD5] dark:divide-[#302923]">
              {orders.map((order) => (
                <tr key={order.id}>
                  <td className="py-4 px-5 font-medium tabular-nums">#{order.number}</td>
                  <td className="py-4 px-5 text-[#57534E] dark:text-[#B5ABA0]">{formatDateShort(order.date_created)}</td>
                  <td className="py-4 px-5">{formatOrderStatus(order.status)}</td>
                  <td className="py-4 px-5 font-medium tabular-nums">
                    {formatMoney(order.total, order.currency_symbol, order.currency)}
                  </td>
                  <td className="py-4 px-5 text-right">
                    <button
                      type="button"
                      onClick={() => navigate(`/my-account/orders/${order.id}`)}
                      className="text-xs underline text-[#1C1917] dark:text-[#F3EFE9] hover:text-[#7C5C3E] dark:hover:text-[#C8A47E]"
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function OrderDetailPage({ orderId }: { orderId: number }) {
  const { customer, authLoading, navigate } = useStore();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    applyPageSeo({
      title: `Order #${orderId} – Kira Secret Skincare`,
      description: 'Order details and shipping summary.',
      canonicalPath: `/my-account/orders/${orderId}`,
      noIndex: true,
    });
  }, [orderId]);

  useEffect(() => {
    if (authLoading) return;
    if (!customer) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    apiRequest<{ order: OrderRecord }>(`/api/account/orders/${orderId}`)
      .then((res) => {
        if (!cancelled) setOrder(res.order);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load order');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, customer, authLoading]);

  if (authLoading || loading) {
    return <div className="max-w-3xl mx-auto px-4 py-16 text-sm text-[#57534E] dark:text-[#B5ABA0]">Loading order details...</div>;
  }

  if (error || !order) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9]">Order Details Unavailable</h1>
        <p className="text-sm text-[#57534E] dark:text-[#B5ABA0]">{error || 'Please sign in as the order owner to view this order.'}</p>
        <button
          type="button"
          onClick={() => navigate('/my-account/orders')}
          className="px-5 py-2.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs rounded-md"
        >
          Back to Order History
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <button
        type="button"
        onClick={() => navigate('/my-account/orders')}
        className="inline-flex items-center gap-1.5 text-xs text-[#57534E] dark:text-[#B5ABA0] hover:text-[#1C1917] dark:hover:text-[#F3EFE9]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Order History</span>
      </button>

      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DFD5] dark:border-[#302923] pb-5">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0]">
            Placed {formatDateShort(order.date_created)}
          </p>
          <h1 className="font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">Order #{order.number}</h1>
        </div>
        <div className="text-right">
          <span className="text-sm font-medium text-[#7C5C3E] dark:text-[#C8A47E] block">{formatOrderStatus(order.status)}</span>
          {order.payment_method_title && (
            <span className="text-xs text-[#57534E] dark:text-[#B5ABA0]">{order.payment_method_title}</span>
          )}
        </div>
      </div>

      <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 space-y-4">
        <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Items</h2>
        <div className="divide-y divide-[#E6DFD5] dark:divide-[#302923] text-sm text-[#1C1917] dark:text-[#F3EFE9]">
          {order.line_items.map((item) => (
            <div key={item.id} className="py-3 flex justify-between gap-4">
              <span>
                {item.name} × {item.quantity}
              </span>
              <span className="tabular-nums font-medium shrink-0">
                {formatMoney(item.total, order.currency_symbol, order.currency)}
              </span>
            </div>
          ))}
        </div>

        <div className="pt-4 border-t border-[#E6DFD5] dark:border-[#302923] space-y-1.5 text-sm">
          <div className="flex justify-between text-[#57534E] dark:text-[#B5ABA0]">
            <span>Subtotal</span>
            <span className="tabular-nums">
              {formatMoney(order.subtotal, order.currency_symbol, order.currency)}
            </span>
          </div>
          {Number(order.discount_total) > 0 && (
            <div className="flex justify-between text-[#7C5C3E] dark:text-[#C8A47E]">
              <span>Discount</span>
              <span className="tabular-nums">
                -{formatMoney(order.discount_total, order.currency_symbol, order.currency)}
              </span>
            </div>
          )}
          <div className="flex justify-between text-[#57534E] dark:text-[#B5ABA0]">
            <span>Shipping</span>
            <span className="tabular-nums">
              {formatMoney(order.shipping_total, order.currency_symbol, order.currency)}
            </span>
          </div>
          <div className="flex justify-between font-semibold text-base text-[#1C1917] dark:text-[#F3EFE9] pt-2 border-t border-[#E6DFD5] dark:border-[#302923]">
            <span>Total</span>
            <span className="tabular-nums">
              {formatMoney(order.total, order.currency_symbol, order.currency)}
            </span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5 text-sm space-y-1">
          <h3 className="font-semibold text-xs uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0]">Billing Address</h3>
          <p className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">
            {order.billing.first_name} {order.billing.last_name}
          </p>
          <p className="text-[#57534E] dark:text-[#B5ABA0]">{order.billing.address_1}</p>
          <p className="text-[#57534E] dark:text-[#B5ABA0]">
            {order.billing.city}, {order.billing.state}
          </p>
          {order.billing.phone && <p className="text-[#57534E] dark:text-[#B5ABA0]">{order.billing.phone}</p>}
        </div>

        <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-5 text-sm space-y-1">
          <h3 className="font-semibold text-xs uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0]">Shipping Address</h3>
          <p className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">
            {order.shipping.first_name} {order.shipping.last_name}
          </p>
          <p className="text-[#57534E] dark:text-[#B5ABA0]">{order.shipping.address_1}</p>
          <p className="text-[#57534E] dark:text-[#B5ABA0]">
            {order.shipping.city}, {order.shipping.state}
          </p>
        </div>
      </div>
    </div>
  );
}

export function TrackOrderPage() {
  const { navigate } = useStore();
  const [orderNumber, setOrderNumber] = useState('');
  const [email, setEmail] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [foundOrder, setFoundOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    applyPageSeo({
      title: 'Track Your Order – Kira Secret Skincare',
      description: 'Check live order and delivery status using your Kira Secret Skincare order number and email address.',
      canonicalPath: '/track-order',
    });
  }, []);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFoundOrder(null);
    setSearching(true);
    try {
      const res = await apiRequest<{ order: OrderRecord }>('/api/orders/lookup', {
        method: 'POST',
        body: { orderNumber, email },
      });
      setFoundOrder(res.order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to locate order.');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-8">
      <div className="border-b border-[#E6DFD5] dark:border-[#302923] pb-6">
        <p className="text-xs uppercase tracking-wider text-[#7C5C3E] dark:text-[#C8A47E]">Customer Care</p>
        <h1 className="mt-1 font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9]">Track Your Order</h1>
        <p className="mt-2 text-sm text-[#57534E] dark:text-[#B5ABA0]">
          Enter your order number and the billing email address used at checkout to check live WooCommerce status.
        </p>
      </div>

      <form
        onSubmit={handleLookup}
        className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 sm:p-8 space-y-4"
      >
        {error && (
          <div role="alert" className="bg-[#FEF2F2] dark:bg-[#2C1515] border border-[#FECACA] dark:border-[#7F1D1D] text-[#991B1B] dark:text-[#FCA5A5] text-xs p-3.5 rounded-md">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="track-order-number" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
              Order Number *
            </label>
            <input
              id="track-order-number"
              type="text"
              required
              value={orderNumber}
              onChange={(e) => setOrderNumber(e.target.value)}
              placeholder="e.g. 13842"
              className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label htmlFor="track-order-email" className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">
              Billing Email *
            </label>
            <input
              id="track-order-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={searching}
          className="px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5] transition-colors disabled:opacity-60"
        >
          {searching ? 'Checking Status...' : 'Check Order Status'}
        </button>
      </form>

      {foundOrder && (
        <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DFD5] dark:border-[#302923] pb-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-[#57534E] dark:text-[#B5ABA0]">
                Placed {formatDateShort(foundOrder.date_created)}
              </p>
              <h2 className="font-display text-3xl text-[#1C1917] dark:text-[#F3EFE9] tabular-nums">
                Order #{foundOrder.number}
              </h2>
            </div>
            <span className="text-sm font-medium text-[#7C5C3E] dark:text-[#C8A47E]">
              {formatOrderStatus(foundOrder.status)}
            </span>
          </div>

          <div className="divide-y divide-[#E6DFD5] dark:divide-[#302923] text-sm text-[#1C1917] dark:text-[#F3EFE9]">
            {foundOrder.line_items.map((item) => (
              <div key={item.id} className="py-3 flex justify-between gap-4">
                <span>
                  {item.name} × {item.quantity}
                </span>
                <span className="tabular-nums font-medium shrink-0">
                  {formatMoney(item.total, foundOrder.currency_symbol, foundOrder.currency)}
                </span>
              </div>
            ))}
          </div>

          <div className="pt-3 border-t border-[#E6DFD5] dark:border-[#302923] flex justify-between font-semibold text-base text-[#1C1917] dark:text-[#F3EFE9]">
            <span>Total</span>
            <span className="tabular-nums">
              {formatMoney(foundOrder.total, foundOrder.currency_symbol, foundOrder.currency)}
            </span>
          </div>

          <div className="pt-2 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-5 py-2.5 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-xs font-medium rounded-md"
            >
              Continue Shopping
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="px-5 py-2.5 border border-[#E6DFD5] dark:border-[#302923] text-[#1C1917] dark:text-[#F3EFE9] text-xs font-medium rounded-md"
            >
              Need Help With This Order?
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
