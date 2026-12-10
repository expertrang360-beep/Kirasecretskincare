export type SupportedCurrency = 'NGN' | 'USD' | 'GBP';

export interface CurrencyRatesResponse {
  base: 'NGN';
  rates: Record<SupportedCurrency, number>;
  lastUpdated: string;
  source: 'live' | 'fallback';
}

const FALLBACK_RATES: Record<SupportedCurrency, number> = {
  NGN: 1,
  USD: 0.000723, // ~ ₦1,383 / $1
  GBP: 0.000568, // ~ ₦1,760 / £1
};

interface CacheEntry {
  rates: Record<SupportedCurrency, number>;
  timestamp: string;
  expiresAt: number;
  source: 'live' | 'fallback';
}

let cachedRates: CacheEntry | null = null;
const CACHE_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours

export async function getExchangeRates(): Promise<CurrencyRatesResponse> {
  const now = Date.now();
  if (cachedRates && cachedRates.expiresAt > now) {
    return {
      base: 'NGN',
      rates: cachedRates.rates,
      lastUpdated: cachedRates.timestamp,
      source: cachedRates.source,
    };
  }

  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4500);

    const res = await fetch('https://open.er-api.com/v6/latest/NGN', {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    clearTimeout(timeout);

    if (res.ok) {
      const data = (await res.json()) as {
        result?: string;
        rates?: Record<string, number>;
        time_last_update_utc?: string;
      };

      if (data && data.rates && typeof data.rates.USD === 'number' && typeof data.rates.GBP === 'number') {
        const liveRates: Record<SupportedCurrency, number> = {
          NGN: 1,
          USD: data.rates.USD,
          GBP: data.rates.GBP,
        };
        const timestamp = new Date().toISOString();
        cachedRates = {
          rates: liveRates,
          timestamp,
          expiresAt: now + CACHE_TTL_MS,
          source: 'live',
        };
        return {
          base: 'NGN',
          rates: liveRates,
          lastUpdated: timestamp,
          source: 'live',
        };
      }
    }
  } catch {
    // Network or rate-provider transient issue; fall back gracefully
  }

  // Fallback if live fetch failed
  const fallbackTimestamp = cachedRates?.timestamp || new Date().toISOString();
  return {
    base: 'NGN',
    rates: cachedRates?.rates || FALLBACK_RATES,
    lastUpdated: fallbackTimestamp,
    source: 'fallback',
  };
}
