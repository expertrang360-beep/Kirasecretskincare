import { assertWooConfiguredInProd, isDevFixtureMode } from '../config';
import { devOrdersStore } from '../devFixtures';
import { UpstreamApiError, wooRestRequest } from '../httpClient';
import type { CustomerAddress, OrderRecord } from '../../src/types/commerce';

interface WooRawOrder {
  id: number;
  number: string;
  status: string;
  currency: string;
  currency_symbol: string;
  date_created: string;
  total: string;
  discount_total: string;
  shipping_total: string;
  total_tax: string;
  payment_method: string;
  payment_method_title: string;
  transaction_id: string;
  customer_id: number;
  customer_note?: string;
  billing: CustomerAddress;
  shipping: CustomerAddress;
  line_items: Array<{
    id: number;
    name: string;
    product_id: number;
    variation_id: number;
    quantity: number;
    sku: string;
    total: string;
    price: number;
    image?: { src?: string };
  }>;
}

function mapOrder(raw: WooRawOrder): OrderRecord {
  const subtotalNum = raw.line_items.reduce((sum, li) => sum + Number(li.total || 0), 0);
  return {
    id: raw.id,
    number: raw.number || String(raw.id),
    status: raw.status,
    currency: raw.currency || 'NGN',
    currency_symbol: raw.currency_symbol || '₦',
    date_created: raw.date_created,
    total: raw.total,
    subtotal: String(subtotalNum),
    discount_total: raw.discount_total || '0',
    shipping_total: raw.shipping_total || '0',
    total_tax: raw.total_tax || '0',
    payment_method: raw.payment_method,
    payment_method_title: raw.payment_method_title,
    transaction_id: raw.transaction_id || '',
    customer_note: raw.customer_note,
    billing: raw.billing,
    shipping: raw.shipping,
    line_items: raw.line_items.map((li) => ({
      id: li.id,
      name: li.name,
      product_id: li.product_id,
      variation_id: li.variation_id,
      quantity: li.quantity,
      sku: li.sku,
      total: li.total,
      price: li.price,
      image: li.image?.src,
    })),
  };
}

export async function listCustomerOrders(customerId: number): Promise<OrderRecord[]> {
  assertWooConfiguredInProd();

  if (isDevFixtureMode()) {
    const orders: OrderRecord[] = [];
    for (const order of devOrdersStore.values()) {
      if ((order as OrderRecord & { customerId?: number }).customerId === customerId) {
        orders.push(order);
      }
    }
    return orders.sort(
      (a, b) => new Date(b.date_created).getTime() - new Date(a.date_created).getTime()
    );
  }

  const { data } = await wooRestRequest<WooRawOrder[]>('orders', {
    query: {
      customer: customerId,
      per_page: 50,
      orderby: 'date',
      order: 'desc',
    },
  });

  return data.map(mapOrder);
}

export async function getCustomerOrderDetail(
  orderId: number,
  customerId: number
): Promise<OrderRecord> {
  assertWooConfiguredInProd();

  if (isDevFixtureMode()) {
    const order = devOrdersStore.get(orderId) as (OrderRecord & { customerId?: number }) | undefined;
    if (!order || order.customerId !== customerId) {
      throw new UpstreamApiError('Order not found.', 404, 'ORDER_NOT_FOUND');
    }
    return order;
  }

  const { data } = await wooRestRequest<WooRawOrder>(`orders/${orderId}`);
  if (data.customer_id !== customerId) {
    throw new UpstreamApiError('You are not authorized to view this order.', 403, 'FORBIDDEN');
  }
  return mapOrder(data);
}

export async function getOrderForPaymentVerification(orderId: number): Promise<WooRawOrder | OrderRecord> {
  assertWooConfiguredInProd();
  if (isDevFixtureMode()) {
    const order = devOrdersStore.get(orderId);
    if (!order) throw new UpstreamApiError('Order not found.', 404, 'ORDER_NOT_FOUND');
    return order;
  }
  const { data } = await wooRestRequest<WooRawOrder>(`orders/${orderId}`);
  return data;
}

export async function markOrderAsPaid(
  orderId: number,
  transactionReference: string,
  gatewayTitle = 'Nomba Checkout'
): Promise<OrderRecord> {
  assertWooConfiguredInProd();

  if (isDevFixtureMode()) {
    const order = devOrdersStore.get(orderId);
    if (!order) throw new UpstreamApiError('Order not found.', 404, 'ORDER_NOT_FOUND');
    order.status = 'processing';
    order.transaction_id = transactionReference;
    order.payment_method_title = gatewayTitle;
    return order;
  }

  const { data } = await wooRestRequest<WooRawOrder>(`orders/${orderId}`, {
    method: 'PUT',
    body: {
      set_paid: true,
      status: 'processing',
      transaction_id: transactionReference,
      payment_method_title: gatewayTitle,
    },
  });

  return mapOrder(data);
}

export async function lookupGuestOrder(input: {
  orderNumber: string;
  email: string;
}): Promise<OrderRecord> {
  assertWooConfiguredInProd();
  const cleanOrderNumber = String(input.orderNumber || '').replace(/^#/, '').trim();
  const cleanEmail = String(input.email || '').trim().toLowerCase();

  if (!cleanOrderNumber || !cleanEmail) {
    throw new UpstreamApiError(
      'Please enter both your order number and the billing email address used at checkout.',
      400,
      'VALIDATION_ERROR'
    );
  }

  if (isDevFixtureMode()) {
    for (const order of devOrdersStore.values()) {
      const orderNum = String(order.number || order.id).trim();
      const orderEmail = String(order.billing?.email || '').trim().toLowerCase();
      if (orderNum === cleanOrderNumber && orderEmail === cleanEmail) {
        return order;
      }
    }
    throw new UpstreamApiError(
      'No matching order was found for that order number and email address.',
      404,
      'ORDER_NOT_FOUND'
    );
  }

  const numericId = /^\d+$/.test(cleanOrderNumber) ? Number(cleanOrderNumber) : 0;
  if (numericId > 0) {
    try {
      const { data } = await wooRestRequest<WooRawOrder>(`orders/${numericId}`);
      if (String(data.billing?.email || '').trim().toLowerCase() === cleanEmail) {
        return mapOrder(data);
      }
      if (String(data.number || data.id) === cleanOrderNumber) {
        throw new UpstreamApiError(
          'No matching order was found for that order number and email address.',
          404,
          'ORDER_NOT_FOUND'
        );
      }
    } catch (err) {
      if (err instanceof UpstreamApiError && err.code === 'ORDER_NOT_FOUND') {
        throw err;
      }
      // Fall through to search by order number if 404 (e.g. custom sequential order number)
    }
  }

  const { data } = await wooRestRequest<WooRawOrder[]>('orders', {
    query: { search: cleanOrderNumber, per_page: 10 },
  });
  const matched = data.find(
    (o) =>
      (String(o.number) === cleanOrderNumber || String(o.id) === cleanOrderNumber) &&
      String(o.billing?.email || '').trim().toLowerCase() === cleanEmail
  );

  if (!matched) {
    throw new UpstreamApiError(
      'No matching order was found for that order number and email address.',
      404,
      'ORDER_NOT_FOUND'
    );
  }

  return mapOrder(matched);
}
