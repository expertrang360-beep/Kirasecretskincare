import type { CurrencyMeta, SupportedCurrency } from '../types/commerce';

export const SUPPORTED_CURRENCIES: Record<SupportedCurrency, CurrencyMeta> = {
  NGN: {
    code: 'NGN',
    symbol: '₦',
    name: 'Nigerian Naira',
    label: 'NGN (₦)',
    flag: '🇳🇬',
    rateFromNgn: 1,
  },
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    label: 'USD ($)',
    flag: '🇺🇸',
    rateFromNgn: 0.000723,
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound',
    label: 'GBP (£)',
    flag: '🇬🇧',
    rateFromNgn: 0.000568,
  },
};

export function convertAndFormatMoney(
  valueInNgn: string | number | undefined | null,
  currency: SupportedCurrency = 'NGN',
  customRates?: Partial<Record<SupportedCurrency, number>>
): string {
  const num = Number(valueInNgn ?? 0);
  const meta = SUPPORTED_CURRENCIES[currency] || SUPPORTED_CURRENCIES.NGN;
  if (!Number.isFinite(num)) return `${meta.symbol}0`;

  const rate = customRates?.[currency] ?? meta.rateFromNgn;
  const converted = num * rate;

  try {
    const locale = currency === 'NGN' ? 'en-NG' : currency === 'USD' ? 'en-US' : 'en-GB';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: meta.code,
      minimumFractionDigits: currency === 'NGN' ? (converted % 1 === 0 ? 0 : 2) : 2,
      maximumFractionDigits: 2,
    }).format(converted);
  } catch {
    return `${meta.symbol}${converted.toLocaleString(undefined, {
      minimumFractionDigits: currency === 'NGN' ? 0 : 2,
      maximumFractionDigits: 2,
    })}`;
  }
}

export function formatMoney(
  value: string | number | undefined | null,
  currencySymbol = '₦',
  currencyCode = 'NGN'
): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return `${currencySymbol}0`;
  try {
    const locale = currencyCode === 'USD' ? 'en-US' : currencyCode === 'GBP' ? 'en-GB' : 'en-NG';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: currencyCode || 'NGN',
      minimumFractionDigits: currencyCode === 'NGN' ? (num % 1 === 0 ? 0 : 2) : 2,
      maximumFractionDigits: 2,
    }).format(num);
  } catch {
    return `${currencySymbol}${num.toLocaleString()}`;
  }
}

export function formatDateShort(iso: string | undefined): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatOrderStatus(status: string): string {
  const map: Record<string, string> = {
    pending: 'Pending Payment',
    processing: 'Processing',
    'on-hold': 'On Hold',
    completed: 'Completed',
    cancelled: 'Cancelled',
    refunded: 'Refunded',
    failed: 'Payment Failed',
  };
  return map[status] || status.charAt(0).toUpperCase() + status.slice(1);
}
