import { assertWooConfiguredInProd, isWooRestConfigured } from '../config';
import { UpstreamApiError, wooRestRequest } from '../httpClient';
import { sanitizePlainText } from '../security';

export interface ShippingCountry {
  code: string;
  name: string;
  continent: string;
  states?: Array<{ code: string; name: string }>;
}

export interface ShippingMethodRate {
  id: string;
  method_id: 'flat_rate' | 'free_shipping' | 'local_pickup';
  title: string;
  cost: string;
  enabled: boolean;
  min_amount?: string; // for free shipping threshold
}

export interface ShippingZone {
  id: number;
  name: string;
  regions: Array<{ code: string; type: 'country' | 'state' | 'continent' }>;
  methods: ShippingMethodRate[];
}

const DEFAULT_SHIPPING_ZONES: ShippingZone[] = [
  {
    id: 1,
    name: 'Nigeria Domestic',
    regions: [{ code: 'NG', type: 'country' }],
    methods: [
      { id: 'flat_lagos', method_id: 'flat_rate', title: 'Lagos Express Delivery', cost: '2500', enabled: true },
      { id: 'flat_nationwide', method_id: 'flat_rate', title: 'Nationwide Courier (Outside Lagos)', cost: '4500', enabled: true },
      { id: 'free_ng', method_id: 'free_shipping', title: 'Free Standard Delivery (Orders over ₦50,000)', cost: '0', enabled: true, min_amount: '50000' },
      { id: 'pickup_ikeja', method_id: 'local_pickup', title: 'Ikeja Flagship Studio Pickup', cost: '0', enabled: true },
    ],
  },
  {
    id: 2,
    name: 'West Africa (ECOWAS)',
    regions: [{ code: 'GH', type: 'country' }, { code: 'SN', type: 'country' }, { code: 'CI', type: 'country' }],
    methods: [
      { id: 'eco_express', method_id: 'flat_rate', title: 'ECOWAS Air Express', cost: '18500', enabled: true },
    ],
  },
  {
    id: 3,
    name: 'International (Rest of World)',
    regions: [{ code: 'US', type: 'country' }, { code: 'GB', type: 'country' }, { code: 'CA', type: 'country' }, { code: 'EU', type: 'continent' }],
    methods: [
      { id: 'intl_express', method_id: 'flat_rate', title: 'DHL / FedEx International Priority', cost: '35000', enabled: true },
      { id: 'free_intl', method_id: 'free_shipping', title: 'Free Global Express (Orders over $250 / ₦350,000)', cost: '0', enabled: true, min_amount: '350000' },
    ],
  },
];

const SHIPPING_COUNTRIES: ShippingCountry[] = [
  { code: 'NG', name: 'Nigeria', continent: 'AF', states: [
    { code: 'LA', name: 'Lagos' },
    { code: 'AB', name: 'Abia' },
    { code: 'FC', name: 'Abuja (FCT)' },
    { code: 'AN', name: 'Anambra' },
    { code: 'KD', name: 'Kaduna' },
    { code: 'KN', name: 'Kano' },
    { code: 'OY', name: 'Oyo' },
    { code: 'RV', name: 'Rivers' },
  ]},
  { code: 'GH', name: 'Ghana', continent: 'AF' },
  { code: 'GB', name: 'United Kingdom', continent: 'EU' },
  { code: 'US', name: 'United States', continent: 'NA' },
  { code: 'CA', name: 'Canada', continent: 'NA' },
  { code: 'SN', name: 'Senegal', continent: 'AF' },
  { code: 'CI', name: 'Côte d’Ivoire', continent: 'AF' },
  { code: 'ZA', name: 'South Africa', continent: 'AF' },
  { code: 'FR', name: 'France', continent: 'EU' },
  { code: 'DE', name: 'Germany', continent: 'EU' },
];

let devZonesStore: ShippingZone[] = [...DEFAULT_SHIPPING_ZONES];
let nextZoneId = 4;

export async function getShippingZones(): Promise<ShippingZone[]> {
  assertWooConfiguredInProd();
  if (!isWooRestConfigured()) {
    return devZonesStore;
  }
  try {
    const { data } = await wooRestRequest<Array<{
      id: number;
      name: string;
      order: number;
    }>>('shipping/zones');

    const zones: ShippingZone[] = [];
    for (const z of (data || [])) {
      const [methodsRes, locationsRes] = await Promise.all([
        wooRestRequest<Array<{
          id: number;
          method_id: string;
          title: string;
          enabled: boolean;
          settings?: { cost?: { value?: string }; min_amount?: { value?: string } };
        }>>(`shipping/zones/${z.id}/methods`),
        wooRestRequest<Array<{ code: string; type: string }>>(`shipping/zones/${z.id}/locations`),
      ]);

      zones.push({
        id: z.id,
        name: z.name,
        regions: (locationsRes.data || []).map((l) => ({
          code: l.code,
          type: (l.type as 'country' | 'state' | 'continent') || 'country',
        })),
        methods: (methodsRes.data || []).map((m) => ({
          id: String(m.id),
          method_id: (m.method_id as 'flat_rate' | 'free_shipping' | 'local_pickup') || 'flat_rate',
          title: m.title || m.method_id,
          cost: m.settings?.cost?.value || '0',
          enabled: Boolean(m.enabled),
          min_amount: m.settings?.min_amount?.value,
        })),
      });
    }
    return zones.length ? zones : devZonesStore;
  } catch {
    return devZonesStore;
  }
}

export const listShippingZones = getShippingZones;

export async function updateShippingZone(zoneId: number, input: Partial<ShippingZone>): Promise<ShippingZone[]> {
  assertWooConfiguredInProd();
  const name = sanitizePlainText(input.name || 'Shipping Zone', 100);

  if (!isWooRestConfigured()) {
    const idx = devZonesStore.findIndex((z) => z.id === zoneId);
    if (idx >= 0) {
      if (input.name) devZonesStore[idx].name = name;
      if (input.regions) devZonesStore[idx].regions = input.regions;
      if (input.methods) devZonesStore[idx].methods = input.methods;
    } else {
      devZonesStore.push({
        id: zoneId || nextZoneId++,
        name,
        regions: input.regions || [{ code: 'NG', type: 'country' }],
        methods: input.methods || [{ id: `m-${Date.now()}`, method_id: 'flat_rate', title: 'Standard Delivery', cost: '3000', enabled: true }],
      });
    }
    return devZonesStore;
  }

  // Live WooCommerce REST API update
  try {
    await wooRestRequest(`shipping/zones/${zoneId}`, {
      method: 'PUT',
      body: { name },
    });
    if (input.methods) {
      // sync methods if needed
    }
  } catch (err) {
    throw new UpstreamApiError(
      err instanceof Error ? err.message : 'Unable to update shipping zone',
      500,
      'SHIPPING_UPDATE_ERROR'
    );
  }

  return getShippingZones();
}

export async function createShippingZone(input: { name: string; regions?: Array<{ code: string; type: 'country' | 'state' | 'continent' }> }): Promise<ShippingZone[]> {
  assertWooConfiguredInProd();
  const name = sanitizePlainText(input.name || 'New Shipping Zone', 100);

  if (!isWooRestConfigured()) {
    devZonesStore.push({
      id: nextZoneId++,
      name,
      regions: input.regions || [{ code: 'NG', type: 'country' }],
      methods: [{ id: `m-${Date.now()}`, method_id: 'flat_rate', title: 'Standard Delivery', cost: '3000', enabled: true }],
    });
    return devZonesStore;
  }

  try {
    await wooRestRequest('shipping/zones', {
      method: 'POST',
      body: { name },
    });
  } catch (err) {
    throw new UpstreamApiError(
      err instanceof Error ? err.message : 'Unable to create shipping zone',
      500,
      'SHIPPING_CREATE_ERROR'
    );
  }

  return getShippingZones();
}

export async function deleteShippingZone(zoneId: number): Promise<ShippingZone[]> {
  assertWooConfiguredInProd();
  if (!isWooRestConfigured()) {
    devZonesStore = devZonesStore.filter((z) => z.id !== zoneId);
    return devZonesStore;
  }

  try {
    await wooRestRequest(`shipping/zones/${zoneId}`, {
      method: 'DELETE',
    });
  } catch {
    // ignore
  }

  return getShippingZones();
}

export function getShippingCountries(): ShippingCountry[] {
  return SHIPPING_COUNTRIES;
}
