import { catalogCache } from '../cache';
import { assertWooConfiguredInProd, isWooRestConfigured, isWooStoreConfigured } from '../config';
import { DEV_REVIEWS } from '../devFixtures';
import { wooRestRequest, wooStoreApiRequest } from '../httpClient';
import { sanitizeEmail, sanitizePlainText, stripHtmlToText } from '../security';
import type { ProductReview } from '../../src/types/commerce';

interface WooRawReview {
  id: number;
  product_id: number;
  product_name?: string;
  reviewer: string;
  review: string;
  rating: number;
  date_created: string;
  verified: boolean;
  status?: 'approved' | 'hold' | 'spam' | 'trash';
}

function decodeHtmlEntities(str: string): string {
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

function mapReview(raw: WooRawReview): ProductReview {
  return {
    id: raw.id,
    product_id: raw.product_id,
    product_name: raw.product_name ? decodeHtmlEntities(sanitizePlainText(raw.product_name, 180)) : undefined,
    reviewer: decodeHtmlEntities(sanitizePlainText(raw.reviewer, 100)),
    review: decodeHtmlEntities(stripHtmlToText(raw.review)),
    rating: Math.min(5, Math.max(1, Number(raw.rating || 5))),
    date_created: raw.date_created,
    verified: Boolean(raw.verified),
    status: raw.status || 'approved',
  };
}

export async function listReviews(productId?: number): Promise<ProductReview[]> {
  assertWooConfiguredInProd();
  if (!isWooStoreConfigured()) {
    return productId
      ? DEV_REVIEWS.filter((r) => r.product_id === productId && r.status === 'approved')
      : DEV_REVIEWS.filter((r) => r.status === 'approved');
  }

  const cacheKey = `reviews:${productId || 'all'}`;
  const cached = catalogCache.get<ProductReview[]>(cacheKey);
  if (cached) return cached;

  let reviews: ProductReview[] = [];
  let restSucceeded = false;
  if (isWooRestConfigured()) {
    try {
      const { data } = await wooRestRequest<WooRawReview[]>('products/reviews', {
        query: {
          product: productId,
          status: 'approved',
          per_page: 20,
        },
      });
      reviews = data.map(mapReview);
      restSucceeded = true;
    } catch {
      // fall through to Store API public reviews
    }
  }

  if (!restSucceeded) {
    try {
      const { data } = await wooStoreApiRequest<WooRawReview[]>('products/reviews', {
        query: {
          product_id: productId,
          per_page: 20,
        },
      });
      reviews = data.map(mapReview);
    } catch {
      reviews = [];
    }
  }

  catalogCache.set(cacheKey, reviews, 1000 * 60 * 10);
  return reviews;
}

export async function submitProductReview(input: {
  productId: number;
  reviewer: string;
  reviewerEmail: string;
  review: string;
  rating: number;
}): Promise<ProductReview> {
  assertWooConfiguredInProd();

  const reviewer = sanitizePlainText(input.reviewer, 80);
  const reviewerEmail = sanitizeEmail(input.reviewerEmail);
  const review = sanitizePlainText(input.review, 1500);
  const rating = Math.min(5, Math.max(1, Math.round(Number(input.rating))));

  if (!input.productId || !reviewer || !reviewerEmail || !review) {
    throw new Error('Please complete your name, valid email, rating, and review message.');
  }

  if (!isWooRestConfigured()) {
    throw new Error(
      'Submitting new reviews requires WOOCOMMERCE_CONSUMER_KEY and WOOCOMMERCE_CONSUMER_SECRET to be configured in Settings → Secrets.'
    );
  }

  const { data } = await wooRestRequest<WooRawReview>('products/reviews', {
    method: 'POST',
    body: {
      product_id: input.productId,
      reviewer,
      reviewer_email: reviewerEmail,
      review,
      rating,
    },
  });

  catalogCache.invalidatePrefix('reviews:');
  return mapReview(data);
}
