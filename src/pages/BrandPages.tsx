import { useEffect, useState } from 'react';
import { ChevronDown, MessageCircle } from 'lucide-react';
import { SmartImage } from '../components/SmartImage';
import { useStore } from '../context/StoreContext';
import { apiRequest } from '../lib/apiClient';
import { applyPageSeo } from '../lib/seo';

export function AboutPage() {
  const { navigate } = useStore();
  useEffect(() => {
    applyPageSeo({
      title: 'About Kira Secret Skincare – Philosophy & Formulations',
      description:
        'Learn about Kira Secret Skincare and our commitment to calm, barrier-supporting daily formulations.',
      canonicalPath: '/about',
    });
  }, []);

  return (
    <div className="max-w-[1140px] mx-auto px-4 sm:px-6 lg:px-8 py-14 space-y-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs uppercase tracking-[0.16em] text-[#7C5C3E] dark:text-[#C8A47E]">About the Brand</p>
          <h1 className="font-display text-4xl sm:text-5xl text-[#1C1917] dark:text-[#F3EFE9] leading-tight">
            Skincare designed for steady, barrier-first radiance
          </h1>
          <p className="text-base text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
            Kira Secret Skincare focuses on thoughtful, uncomplicated daily routines. Every formula is curated to support hydration, even skin tone, and long-term barrier resilience without unnecessary complexity.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5]"
          >
            Explore the Collection
          </button>
        </div>

        <div className="lg:col-span-6">
          <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F3EFE9] dark:bg-[#1E1A17]">
            <SmartImage
              src="/src/assets/images/editorial_ritual_story_1796899661249.jpg"
              alt="Kira Secret Skincare apothecary formulation table"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-10 border-t border-[#E6DFD5] dark:border-[#302923]">
        <div>
          <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Ingredient Clarity</h2>
          <p className="mt-2 text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
            Full ingredient lists and usage guidance are published directly from our product catalog so you know what touches your skin.
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Balanced Daily Rituals</h2>
          <p className="mt-2 text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
            Gentle amino cleansing, humectant-rich serums, and ceramide barrier creams designed to layer effortlessly morning and evening.
          </p>
        </div>
        <div>
          <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Direct Care &amp; Support</h2>
          <p className="mt-2 text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
            Dedicated customer guidance via email and WhatsApp concierge to help you choose products suited to your skin goals.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactPage() {
  const { showToast } = useStore();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<string | null>(null);

  const whatsappNumber = (import.meta.env.VITE_WHATSAPP_NUMBER as string | undefined) || '';
  const cleanWa = whatsappNumber.replace(/[^0-9]/g, '');

  useEffect(() => {
    applyPageSeo({
      title: 'Contact Us – Kira Secret Skincare',
      description: 'Reach Kira Secret Skincare customer care for order inquiries or routine guidance.',
      canonicalPath: '/contact',
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSending(true);
    try {
      const res = await apiRequest<{ message: string }>('/api/contact', {
        method: 'POST',
        body: { name, email, message },
      });
      setSent(res.message);
      setName('');
      setEmail('');
      setMessage('');
      showToast('Message received');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to send message');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
        <div className="lg:col-span-5 space-y-5">
          <p className="text-xs uppercase tracking-[0.16em] text-[#7C5C3E] dark:text-[#C8A47E]">Customer Care</p>
          <h1 className="font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9]">Contact Kira Secret</h1>
          <p className="text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">
            Questions about an existing WooCommerce order, delivery timelines, or selecting a routine? Send us a note and our team will assist promptly.
          </p>

          {cleanWa && (
            <a
              href={`https://wa.me/${cleanWa}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2.5 px-5 py-3 bg-[#F3EFE9] dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-md text-xs font-medium text-[#1C1917] dark:text-[#F3EFE9] hover:border-[#7C5C3E] dark:hover:border-[#C8A47E]"
            >
              <MessageCircle className="w-4 h-4 text-[#7C5C3E] dark:text-[#C8A47E]" />
              <span>Chat on WhatsApp Concierge</span>
            </a>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-8 space-y-4"
        >
          {sent && (
            <div className="bg-[#F3EFE9] dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] p-4 rounded-md text-xs text-[#1C1917] dark:text-[#F3EFE9]">
              {sent}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">Full Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">Email Address</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#57534E] dark:text-[#B5ABA0] mb-1">Message</label>
            <textarea
              required
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full bg-white dark:bg-[#241F1B] border border-[#E6DFD5] dark:border-[#3A312A] text-[#1C1917] dark:text-[#F3EFE9] rounded-md px-3.5 py-2.5 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={sending}
            className="px-6 py-3 bg-[#1C1917] text-[#FAF8F5] dark:bg-[#FAF8F5] dark:text-[#1C1917] text-sm font-medium rounded-md hover:bg-[#332E2A] dark:hover:bg-[#E6DFD5]"
          >
            {sending ? 'Sending...' : 'Send Message'}
          </button>
        </form>
      </div>
    </div>
  );
}

const FAQ_ITEMS = [
  {
    q: 'How are orders and inventory managed?',
    a: 'All product availability, pricing, coupons, and customer orders are synced directly with our WooCommerce store database so stock counts and order statuses remain accurate.',
  },
  {
    q: 'Which payment methods are accepted?',
    a: 'Online payments are processed through our configured Nomba WooCommerce payment gateway supporting cards, bank transfers, and USSD, verified server-side before order confirmation.',
  },
  {
    q: 'Can I track my past WooCommerce orders?',
    a: 'Yes. Sign in with your existing customer email on the My Account page to view your complete order history, billing and shipping addresses, and order status.',
  },
  {
    q: 'How long does shipping take?',
    a: 'Orders are carefully packed and dispatched within 24–48 business hours. Metro deliveries typically arrive in 2–4 business days, with express options available at checkout.',
  },
  {
    q: 'What is your returns policy?',
    a: 'Unopened, sealed products in original packaging may be eligible for return or exchange within 7 days of delivery. Please contact our care team with your order number.',
  },
];

export function FaqPage() {
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  useEffect(() => {
    applyPageSeo({
      title: 'Frequently Asked Questions – Kira Secret Skincare',
      description: 'Answers to common questions about ordering, shipping, payments, and skincare care.',
      canonicalPath: '/faq',
    });
  }, []);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <div className="border-b border-[#E6DFD5] dark:border-[#302923] pb-6">
        <p className="text-xs uppercase tracking-wider text-[#7C5C3E] dark:text-[#C8A47E]">Support</p>
        <h1 className="mt-1 font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9]">Frequently Asked Questions</h1>
      </div>

      <div className="mt-8 divide-y divide-[#E6DFD5] dark:divide-[#302923]">
        {FAQ_ITEMS.map((item, idx) => {
          const open = openIdx === idx;
          return (
            <div key={item.q} className="py-5">
              <button
                type="button"
                onClick={() => setOpenIdx(open ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left"
              >
                <span className="text-base font-medium text-[#1C1917] dark:text-[#F3EFE9]">{item.q}</span>
                <ChevronDown
                  className={`w-4 h-4 text-[#57534E] dark:text-[#B5ABA0] shrink-0 transition-transform ${
                    open ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {open && <p className="mt-3 text-sm text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">{item.a}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function PolicyPage({
  type,
}: {
  type: 'shipping' | 'returns' | 'privacy' | 'terms';
}) {
  const content = {
    shipping: {
      title: 'Shipping & Delivery Policy',
      path: '/shipping-delivery',
      sections: [
        {
          heading: 'Processing Time',
          body: 'Orders confirmed through WooCommerce are inspected, cushioned in recyclable glass-safe packaging, and handed over to our courier partners within 24–48 business hours.',
        },
        {
          heading: 'Delivery Rates & Regions',
          body: 'Exact shipping rates are calculated dynamically during checkout via WooCommerce shipping zones based on your selected delivery city, state, and service speed.',
        },
        {
          heading: 'Order Tracking',
          body: 'Signed-in customers can review order fulfillment progress under My Account → Order History.',
        },
      ],
    },
    returns: {
      title: 'Returns & Refund Policy',
      path: '/returns-refunds',
      sections: [
        {
          heading: 'Eligibility',
          body: 'For hygiene and product safety, skincare formulations are eligible for return or replacement within 7 days of delivery only if unopened, unused, and with original tamper seals intact.',
        },
        {
          heading: 'Damaged or Incorrect Items',
          body: 'If an item arrives damaged in transit or differs from your order confirmation, please contact our support team within 48 hours with your order number and photos.',
        },
        {
          heading: 'Refund Processing',
          body: 'Approved refunds are issued back to the original payment method once the returned parcel has been inspected.',
        },
      ],
    },
    privacy: {
      title: 'Privacy Policy',
      path: '/privacy-policy',
      sections: [
        {
          heading: 'Information We Collect',
          body: 'We collect only the customer, billing, and shipping details required to process your WooCommerce orders, authenticate your customer account, and deliver your purchases.',
        },
        {
          heading: 'Payment Security',
          body: 'Payment card and bank credentials are handled directly by our configured Nomba payment gateway. Kira Secret Skincare never stores sensitive card numbers or WordPress password hashes in browser storage.',
        },
        {
          heading: 'Session Cookies',
          body: 'Secure HttpOnly session and cart tokens are used strictly to preserve your shopping bag and authenticated account state.',
        },
      ],
    },
    terms: {
      title: 'Terms & Conditions',
      path: '/terms-and-conditions',
      sections: [
        {
          heading: 'Storefront Pricing & Availability',
          body: 'All product prices, taxes, coupon eligibility, and inventory levels are governed by our WooCommerce store catalog and validated server-side prior to order creation.',
        },
        {
          heading: 'Order Acceptance & Payment Verification',
          body: 'An order is marked paid and queued for fulfillment only after server-side transaction verification with our payment gateway.',
        },
        {
          heading: 'Cosmetic Guidance',
          body: 'Our skincare products are formulated for topical cosmetic care. Patch-test new formulations prior to full application and discontinue use if irritation occurs.',
        },
      ],
    },
  }[type];

  useEffect(() => {
    applyPageSeo({
      title: `${content.title} – Kira Secret Skincare`,
      description: content.sections[0].body,
      canonicalPath: content.path,
    });
  }, [content]);

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14 space-y-8">
      <div className="border-b border-[#E6DFD5] dark:border-[#302923] pb-6">
        <p className="text-xs uppercase tracking-wider text-[#7C5C3E] dark:text-[#C8A47E]">Store Policies</p>
        <h1 className="mt-1 font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9]">{content.title}</h1>
      </div>

      <div className="space-y-8">
        {content.sections.map((sec) => (
          <section key={sec.heading} className="space-y-2">
            <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">{sec.heading}</h2>
            <p className="text-sm sm:text-base text-[#57534E] dark:text-[#B5ABA0] leading-relaxed">{sec.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
