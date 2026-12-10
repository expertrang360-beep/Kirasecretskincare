import crypto from 'crypto';
import { catalogCache } from '../cache';
import { getServerConfig, isNombaConfigured, isWooRestConfigured } from '../config';
import { fetchWithTimeout, UpstreamApiError, wooRestRequest } from '../httpClient';
import { hasProcessedIdempotencyKey, markIdempotencyKey, sanitizePlainText } from '../security';
import type { PaymentGatewayInfo } from '../../src/types/commerce';
import { getOrderForPaymentVerification, markOrderAsPaid } from './orderService';

interface WooGatewayRaw {
  id: string;
  title: string;
  description: string;
  enabled: boolean;
  method_supports?: string[];
  settings?: {
    instructions?: { value?: string };
  };
}

function decodeEntities(str: string): string {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&#038;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'")
    .replace(/&#8217;/g, '’')
    .replace(/&#8211;/g, '–')
    .replace(/&ndash;/g, '–');
}

export async function inspectPaymentGateways(): Promise<PaymentGatewayInfo[]> {
  const cfg = getServerConfig();
  const nombaReady = isNombaConfigured(cfg);

  if (!isWooRestConfigured(cfg)) {
    return [
      {
        id: 'nomba',
        title: 'Nomba Checkout (Cards, Bank Transfer & USSD)',
        description:
          'Server-side Nomba payment bridge. Requires NOMBA_CLIENT_ID, NOMBA_SECRET_KEY, and NOMBA_ACCOUNT_ID to process live transactions.',
        enabled: true,
        supportsStoreApi: false,
        requiresServerBridge: true,
        configured: nombaReady,
        configurationNotes: nombaReady
          ? 'Nomba API credentials detected.'
          : 'Nomba credentials are not yet configured. Orders remain pending until Nomba is configured.',
      },
    ];
  }

  const cached = catalogCache.get<PaymentGatewayInfo[]>('payment:gateways');
  if (cached) return cached;

  const { data } = await wooRestRequest<WooGatewayRaw[]>('payment_gateways');
  const enabled = data.filter((g) => g.enabled);

  const mapped = enabled.map((g) => {
    const isNomba = g.id.toLowerCase().includes('nomba');
    const supportsBlocks = Boolean(g.method_supports?.includes('woocommerce_blocks'));
    const rawDesc = g.settings?.instructions?.value || g.description || '';
    return {
      id: g.id,
      title: decodeEntities(sanitizePlainText(g.title, 160)),
      description: decodeEntities(sanitizePlainText(rawDesc.replace(/<[^>]+>/g, ' '), 1200)),
      enabled: g.enabled,
      supportsStoreApi: supportsBlocks,
      requiresServerBridge: isNomba && !supportsBlocks,
      configured: isNomba ? nombaReady || supportsBlocks : true,
      configurationNotes:
        isNomba && !supportsBlocks && !nombaReady
          ? 'Online card payment via Nomba awaits server API keys, or choose Direct Bank Transfer to complete your order now.'
          : undefined,
    };
  });

  catalogCache.set('payment:gateways', mapped, 1000 * 60 * 5);
  return mapped;
}

async function getNombaAccessToken(): Promise<string> {
  const cfg = getServerConfig();
  if (!isNombaConfigured(cfg)) {
    throw new UpstreamApiError(
      'Nomba payment gateway is not configured. Please set NOMBA_CLIENT_ID, NOMBA_SECRET_KEY, and NOMBA_ACCOUNT_ID on the server.',
      503,
      'NOMBA_NOT_CONFIGURED'
    );
  }

  const resp = await fetchWithTimeout(`${cfg.nomba.apiBaseUrl}/v1/auth/token/issue`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      accountId: cfg.nomba.accountId,
    },
    body: JSON.stringify({
      grant_type: 'client_credentials',
      client_id: cfg.nomba.clientId,
      client_secret: cfg.nomba.secretKey,
    }),
  });

  if (!resp.ok) {
    throw new UpstreamApiError('Unable to authenticate with Nomba payment gateway.', 502, 'NOMBA_AUTH_FAILED');
  }

  const json = (await resp.json()) as { data?: { access_token?: string } };
  const token = json?.data?.access_token;
  if (!token) {
    throw new UpstreamApiError('Nomba did not return an access token.', 502, 'NOMBA_TOKEN_MISSING');
  }
  return token;
}

export async function initiateNombaPayment(input: {
  orderId: number;
  customerEmail: string;
  callbackUrl: string;
}): Promise<{
  checkoutLink: string;
  orderReference: string;
}> {
  const cfg = getServerConfig();
  if (!isNombaConfigured(cfg)) {
    throw new UpstreamApiError(
      'Nomba payment credentials are not configured yet. Configure NOMBA_CLIENT_ID, NOMBA_SECRET_KEY, and NOMBA_ACCOUNT_ID to initiate live checkout.',
      503,
      'NOMBA_NOT_CONFIGURED'
    );
  }

  const order = await getOrderForPaymentVerification(input.orderId);
  const amount = Number(order.total);
  const currency = order.currency || 'NGN';
  if (!Number.isFinite(amount) || amount <= 0) {
    throw new UpstreamApiError('Invalid order amount for payment.', 400, 'INVALID_AMOUNT');
  }

  const orderReference = `KIRA-${input.orderId}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const accessToken = await getNombaAccessToken();

  const resp = await fetchWithTimeout(`${cfg.nomba.apiBaseUrl}/v1/checkout/order`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
      accountId: cfg.nomba.accountId,
    },
    body: JSON.stringify({
      order: {
        orderReference,
        customerId: String(input.orderId),
        callbackUrl: input.callbackUrl,
        customerEmail: input.customerEmail,
        amount: amount.toFixed(2),
        currency,
      },
      tokenizeCard: false,
    }),
  });

  if (!resp.ok) {
    throw new UpstreamApiError('Nomba payment initiation failed.', 502, 'NOMBA_INITIATE_FAILED');
  }

  const data = (await resp.json()) as {
    data?: { checkoutLink?: string; orderReference?: string };
  };

  if (!data?.data?.checkoutLink) {
    throw new UpstreamApiError('Nomba did not return a checkout link.', 502, 'NOMBA_LINK_MISSING');
  }

  return {
    checkoutLink: data.data.checkoutLink,
    orderReference: data.data.orderReference || orderReference,
  };
}

export async function verifyAndSettleNombaTransaction(input: {
  orderId: number;
  orderReference: string;
}): Promise<{
  verified: boolean;
  alreadyProcessed: boolean;
  status: string;
  message: string;
}> {
  const cfg = getServerConfig();
  const cleanRef = sanitizePlainText(input.orderReference, 120);
  if (!cleanRef) {
    throw new UpstreamApiError('Missing transaction reference.', 400, 'MISSING_REFERENCE');
  }

  const idempotencyKey = `nomba:tx:${cleanRef}`;
  if (hasProcessedIdempotencyKey(idempotencyKey)) {
    return {
      verified: true,
      alreadyProcessed: true,
      status: 'processing',
      message: 'Transaction was already verified and settled.',
    };
  }

  if (!isNombaConfigured(cfg)) {
    throw new UpstreamApiError(
      'Nomba verification cannot run until NOMBA_CLIENT_ID, NOMBA_SECRET_KEY, and NOMBA_ACCOUNT_ID are configured.',
      503,
      'NOMBA_NOT_CONFIGURED'
    );
  }

  const order = await getOrderForPaymentVerification(input.orderId);
  const accessToken = await getNombaAccessToken();

  const resp = await fetchWithTimeout(
    `${cfg.nomba.apiBaseUrl}/v1/checkout/transaction?orderReference=${encodeURIComponent(cleanRef)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        accountId: cfg.nomba.accountId,
      },
    }
  );

  if (!resp.ok) {
    throw new UpstreamApiError('Unable to verify transaction with Nomba.', 502, 'NOMBA_VERIFY_FAILED');
  }

  const payload = (await resp.json()) as {
    data?: {
      transactionDetails?: {
        statusCode?: string;
        amount?: number | string;
        currency?: string;
        orderReference?: string;
      };
    };
  };

  const tx = payload?.data?.transactionDetails;
  const paidAmount = Number(tx?.amount || 0);
  const expectedAmount = Number(order.total || 0);
  const txCurrency = (tx?.currency || 'NGN').toUpperCase();
  const orderCurrency = (order.currency || 'NGN').toUpperCase();
  const isSuccess = tx?.statusCode === '00' || tx?.statusCode?.toLowerCase() === 'success';

  if (!isSuccess) {
    return {
      verified: false,
      alreadyProcessed: false,
      status: 'failed',
      message: 'Payment has not been confirmed by Nomba.',
    };
  }

  if (Math.abs(paidAmount - expectedAmount) > 0.01 || txCurrency !== orderCurrency) {
    throw new UpstreamApiError(
      'Transaction amount or currency mismatch detected during verification.',
      400,
      'PAYMENT_MISMATCH'
    );
  }

  await markOrderAsPaid(input.orderId, cleanRef, 'Nomba Payment Gateway');
  markIdempotencyKey(idempotencyKey, { orderId: input.orderId });

  return {
    verified: true,
    alreadyProcessed: false,
    status: 'processing',
    message: 'Payment verified with Nomba and order updated in WooCommerce.',
  };
}
