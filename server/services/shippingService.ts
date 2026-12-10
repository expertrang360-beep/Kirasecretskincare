import { catalogCache } from '../cache';
import { assertWooConfiguredInProd, isDevFixtureMode } from '../config';
import { wooRestRequest } from '../httpClient';
import type { CartState } from '../../src/types/commerce';
import { getCart, selectCartShippingRate } from './cartService';

export interface ShippingZoneSummary {
  id: number;
  name: string;
}

export async function listShippingZones(): Promise<ShippingZoneSummary[]> {
  assertWooConfiguredInProd();
  if (isDevFixtureMode()) {
    return [
      { id: 1, name: 'Lagos & Metro Delivery' },
      { id: 2, name: 'Nationwide Express' },
    ];
  }

  const cached = catalogCache.get<ShippingZoneSummary[]>('shipping:zones');
  if (cached) return cached;

  const { data } = await wooRestRequest<Array<{ id: number; name: string }>>('shipping/zones');
  const zones = data.map((z) => ({ id: z.id, name: z.name }));
  catalogCache.set('shipping:zones', zones, 1000 * 60 * 10);
  return zones;
}

export async function selectShippingMethod(
  cartToken: string | undefined,
  rateId: string
): Promise<{ cart: CartState; cartToken: string }> {
  return selectCartShippingRate(cartToken, rateId);
}

export async function getCartShippingOptions(cartToken?: string) {
  const { cart, cartToken: token } = await getCart(cartToken);
  return {
    rates: cart.shipping_rates,
    selectedRate: cart.selected_shipping_rate,
    cartToken: token,
  };
}
