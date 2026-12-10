export function formatMoney(
  value: string | number | undefined | null,
  currencySymbol = '₦',
  currencyCode = 'NGN'
): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return `${currencySymbol}0`;
  try {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: currencyCode || 'NGN',
      maximumFractionDigits: num % 1 === 0 ? 0 : 2,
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
