const CURRENCY_FMT = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const COMPACT_CURRENCY_FMT = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

/** Format a numeric rupee value like `₹34,285.00`. */
export function formatCurrency(value) {
  return CURRENCY_FMT.format(Number(value) || 0);
}

/** Format a compact rupee value like `₹34,285` or `₹40,000`. */
export function formatWholeCurrency(value) {
  return COMPACT_CURRENCY_FMT.format(Number(value) || 0);
}

/** Format `YYYY-MM-DD` as `14 Dec 2026`. */
export function formatDisplayDate(isoDate) {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

/** Return today's date as `YYYY-MM-DD` in UTC. */
export function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

export const CATEGORY_OPTIONS = [
  'Food',
  'Transportation',
  'Shopping',
  'Entertainment',
  'Healthcare',
  'Education',
  'Bills',
  'Others',
];

export const PAYMENT_METHODS = [
  'UPI (GPay)',
  'HDFC Regalia •••• 4821',
  'ICICI Amazon Pay •••• 1094',
  'SBI Savings •••• 7730',
];

/** Return icon name for a category or activity item. */
export function getCategoryIcon(category) {
  const icons = {
    Food: 'restaurant',
    Transportation: 'directions_car',
    Shopping: 'shopping_bag',
    Entertainment: 'movie',
    Healthcare: 'medical_services',
    Education: 'school',
    Bills: 'receipt',
    Others: 'more_horiz',
  };
  return icons[category] || 'receipt_long';
}
