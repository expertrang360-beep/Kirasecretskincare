import { useEffect, useState } from 'react';
import { CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { apiRequest } from '../lib/apiClient';
import { applyPageSeo } from '../lib/seo';
import type { IntegrationHealthStatus } from '../types/commerce';

export function IntegrationSetupPage() {
  const [health, setHealth] = useState<IntegrationHealthStatus | null>(null);
  const [loading, setLoading] = useState(true);

  const loadHealth = () => {
    setLoading(true);
    apiRequest<IntegrationHealthStatus>('/api/health')
      .then((res) => setHealth(res))
      .catch(() => null)
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    applyPageSeo({
      title: 'WooCommerce & Nomba Integration Setup – Kira Secret Skincare',
      description: 'Server-side WooCommerce, WordPress Auth, Nomba Gateway, and Vercel deployment configuration status.',
      canonicalPath: '/integration-setup',
      noIndex: true,
    });
    loadHealth();
  }, []);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-14 space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6DFD5] dark:border-[#302923] pb-6">
        <div>
          <p className="text-xs uppercase tracking-wider text-[#7C5C3E] dark:text-[#C8A47E]">Architecture &amp; Deployment</p>
          <h1 className="mt-1 font-display text-4xl text-[#1C1917] dark:text-[#F3EFE9]">
            WooCommerce &amp; Nomba Integration Setup
          </h1>
          <p className="mt-2 text-sm text-[#57534E] dark:text-[#B5ABA0]">
            Live server-side configuration diagnostics. Secret keys are never exposed to the browser.
          </p>
        </div>

        <button
          type="button"
          onClick={loadHealth}
          className="inline-flex items-center gap-2 px-4 py-2 border border-[#E6DFD5] dark:border-[#302923] bg-white dark:bg-[#1E1A17] text-[#1C1917] dark:text-[#F3EFE9] rounded-md text-xs font-medium hover:border-[#1C1917] dark:hover:border-[#D6CFC5]"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Re-check Health</span>
        </button>
      </div>

      {/* Live Diagnostics */}
      {loading ? (
        <p className="text-sm text-[#57534E] dark:text-[#B5ABA0]">Checking server integration status...</p>
      ) : health ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">WooCommerce Store</h2>
              {health.woocommerce.reachable ? (
                <CheckCircle2 className="w-5 h-5 text-[#166534] dark:text-[#4ADE80]" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-[#7C5C3E] dark:text-[#C8A47E]" />
              )}
            </div>
            <dl className="text-xs space-y-2 text-[#57534E] dark:text-[#B5ABA0]">
              <div className="flex justify-between">
                <dt>Operating Mode</dt>
                <dd className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">
                  {health.mode === 'live' ? 'Live WooCommerce' : 'Development Fixtures'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>WOOCOMMERCE_STORE_URL</dt>
                <dd className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">
                  {health.woocommerce.storeUrlConfigured ? 'Configured' : 'Missing'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>REST API Keys</dt>
                <dd className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">
                  {health.woocommerce.restApiConfigured ? 'Configured' : 'Pending'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt>Store API Reachable</dt>
                <dd className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">
                  {health.woocommerce.reachable ? 'Connected' : 'Not Connected'}
                </dd>
              </div>
              {health.woocommerce.error && (
                <p className="pt-2 text-[#991B1B] dark:text-[#FCA5A5]">{health.woocommerce.error}</p>
              )}
            </dl>
          </div>

          <div className="bg-white dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">Nomba Payment Gateway</h2>
              {health.nomba.configured ? (
                <CheckCircle2 className="w-5 h-5 text-[#166534] dark:text-[#4ADE80]" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-[#7C5C3E] dark:text-[#C8A47E]" />
              )}
            </div>
            <dl className="text-xs space-y-2 text-[#57534E] dark:text-[#B5ABA0]">
              <div className="flex justify-between">
                <dt>Bridge Architecture</dt>
                <dd className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">{health.nomba.bridgeMode}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Credentials Status</dt>
                <dd className="font-medium text-[#1C1917] dark:text-[#F3EFE9]">
                  {health.nomba.configured ? 'Configured' : 'Requires Configuration'}
                </dd>
              </div>
              {health.nomba.missingVariables.length > 0 && (
                <div className="pt-2">
                  <dt className="font-medium text-[#1C1917] dark:text-[#F3EFE9] mb-1">Missing Server Env Variables:</dt>
                  <dd className="font-mono text-[11px] text-[#7C5C3E] dark:text-[#C8A47E]">
                    {health.nomba.missingVariables.join(', ')}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      ) : null}

      {/* Configuration Checklist */}
      <div className="bg-[#F3EFE9]/70 dark:bg-[#1E1A17] border border-[#E6DFD5] dark:border-[#302923] rounded-xl p-6 sm:p-8 space-y-6 text-sm text-[#57534E] dark:text-[#B5ABA0]">
        <section className="space-y-2">
          <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">1. WooCommerce API Keys &amp; Store API</h2>
          <p className="leading-relaxed">
            In WordPress Admin → WooCommerce → Settings → Advanced → REST API, create API keys for this headless server. Use Read/Write permissions only when order creation, customer registration, and payment settlement require it; never prefix keys with <code className="text-[#1C1917] dark:text-[#F3EFE9]">VITE_</code> or <code className="text-[#1C1917] dark:text-[#F3EFE9]">NEXT_PUBLIC_</code>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">2. WordPress Customer Authentication Bridge</h2>
          <p className="leading-relaxed">
            Install a WordPress JWT authentication plugin (exposing <code className="text-[#1C1917] dark:text-[#F3EFE9]">/wp-json/jwt-auth/v1/token</code>) or configure <code className="text-[#1C1917] dark:text-[#F3EFE9]">WORDPRESS_JWT_ENDPOINT</code> so existing WordPress customers can authenticate with their existing WordPress passwords without creating a duplicate user database.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">3. Nomba Gateway &amp; Idempotent Verification</h2>
          <p className="leading-relaxed">
            Set <code className="text-[#1C1917] dark:text-[#F3EFE9]">NOMBA_CLIENT_ID</code>, <code className="text-[#1C1917] dark:text-[#F3EFE9]">NOMBA_SECRET_KEY</code>, <code className="text-[#1C1917] dark:text-[#F3EFE9]">NOMBA_ACCOUNT_ID</code>, and <code className="text-[#1C1917] dark:text-[#F3EFE9]">NOMBA_WEBHOOK_SECRET</code> on the server. Payments are initiated via <code className="text-[#1C1917] dark:text-[#F3EFE9]">/api/payment/nomba/initiate</code> and verified strictly server-side via <code className="text-[#1C1917] dark:text-[#F3EFE9]">/api/payment/nomba/verify</code> and <code className="text-[#1C1917] dark:text-[#F3EFE9]">/api/webhooks/nomba</code> before marking WooCommerce orders paid.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">4. WooCommerce Webhooks</h2>
          <p className="leading-relaxed">
            Configure WooCommerce webhooks pointing to <code className="text-[#1C1917] dark:text-[#F3EFE9]">https://kirasecretskincare1.com/api/webhooks/woocommerce</code> using <code className="text-[#1C1917] dark:text-[#F3EFE9]">WOOCOMMERCE_WEBHOOK_SECRET</code> for topics: <code className="text-[#1C1917] dark:text-[#F3EFE9]">product.created</code>, <code className="text-[#1C1917] dark:text-[#F3EFE9]">product.updated</code>, <code className="text-[#1C1917] dark:text-[#F3EFE9]">product.deleted</code>, <code className="text-[#1C1917] dark:text-[#F3EFE9]">order.created</code>, <code className="text-[#1C1917] dark:text-[#F3EFE9]">order.updated</code>, and <code className="text-[#1C1917] dark:text-[#F3EFE9]">order.deleted</code>.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-2xl text-[#1C1917] dark:text-[#F3EFE9]">5. Vercel Production Release &amp; Rollback</h2>
          <p className="leading-relaxed">
            Isolate staging credentials in Vercel Preview environment variables and production credentials in Production. Keep the WordPress origin on a subdomain (e.g. <code className="text-[#1C1917] dark:text-[#F3EFE9]">cms.kirasecretskincare1.com</code>) while pointing <code className="text-[#1C1917] dark:text-[#F3EFE9]">kirasecretskincare1.com</code> to Vercel only after full checkout and Nomba verification testing. To roll back, repoint DNS A/CNAME records back to the WordPress host.
          </p>
        </section>
      </div>
    </div>
  );
}
