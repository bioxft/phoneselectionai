import type {
  CartItem,
  CurrencyCode,
  OrderLineItem,
  Phone,
  PhoneScores,
  PriorityMode,
} from '../types/phone.ts';

export const EXCHANGE_RATE_INR_PER_USD = 84;

export const BUDGET_LIMITS: Record<CurrencyCode, { min: number; max: number; step: number; defaultMin: number; defaultMax: number }> = {
  INR: {
    min: 10000,
    max: 150000,
    step: 5000,
    defaultMin: 25000,
    defaultMax: 65000,
  },
  USD: {
    min: 150,
    max: 1700,
    step: 50,
    defaultMin: 300,
    defaultMax: 800,
  },
};

export const PROMO_CODES: Record<string, { label: string; rate: number; flatInr?: number; flatUsd?: number }> = {
  MATCH10: { label: '10% Instant AI Match Discount', rate: 0.1 },
  FLAGSHIP5: { label: '5% Flagship Privilege', rate: 0.05 },
  SAVE2000: { label: 'Flat Instant Savings', rate: 0, flatInr: 2000, flatUsd: 25 },
};

export function getPhonePrice(phone: Phone, currency: CurrencyCode): number {
  return currency === 'INR' ? phone.basePriceInr : phone.basePriceUsd;
}

export function getDisplayPhoneName(brand: string, name: string): string {
  const b = brand.trim();
  const n = name.trim();
  if (!b) return n;
  return n.toLowerCase().startsWith(b.toLowerCase()) ? n : `${b} ${n}`;
}

export function formatPrice(amount: number, currency: CurrencyCode): string {
  const rounded = Math.round(amount);
  if (currency === 'INR') {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(rounded);
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(rounded);
}

export function computePriorityScore(scores: PhoneScores, priority: PriorityMode): number {
  switch (priority) {
    case 'pro-camera':
      return (
        scores.camera * 0.42 +
        scores.display * 0.2 +
        scores.performance * 0.16 +
        scores.battery * 0.12 +
        scores.value * 0.1
      );
    case 'heavy-gaming':
      return (
        scores.performance * 0.42 +
        scores.battery * 0.24 +
        scores.display * 0.2 +
        scores.value * 0.1 +
        scores.camera * 0.04
      );
    case 'battery-beast':
      return (
        scores.battery * 0.44 +
        scores.value * 0.2 +
        scores.performance * 0.16 +
        scores.display * 0.12 +
        scores.camera * 0.08
      );
    case 'compact-clean':
      return (
        scores.display * 0.25 +
        scores.camera * 0.25 +
        scores.value * 0.2 +
        scores.performance * 0.15 +
        scores.battery * 0.15
      );
    case 'all-rounder':
    default:
      return (
        scores.display * 0.2 +
        scores.performance * 0.22 +
        scores.camera * 0.22 +
        scores.battery * 0.18 +
        scores.value * 0.18
      );
  }
}

export function selectCandidatePhones(
  catalog: Phone[],
  minBudget: number,
  maxBudget: number,
  currency: CurrencyCode,
  priority: PriorityMode,
  limitCount = 6
): Phone[] {
  const low = Math.min(minBudget, maxBudget);
  const high = Math.max(minBudget, maxBudget);

  const scorePhone = (p: Phone): number => {
    const base = computePriorityScore(p.scores, priority);
    const matchesPriorityTag = p.bestFor.includes(priority) ? 0.45 : 0;
    const compactBonus =
      priority === 'compact-clean' && p.specs.weightGrams <= 190 ? 0.5 : 0;
    return base + matchesPriorityTag + compactBonus;
  };

  const inBracket = catalog
    .filter((p) => {
      const price = getPhonePrice(p, currency);
      return price >= low && price <= high;
    })
    .sort((a, b) => scorePhone(b) - scorePhone(a));

  if (inBracket.length >= 4) {
    return inBracket.slice(0, limitCount);
  }

  // Expand to closest phones around bracket midpoint if bracket is narrow
  const mid = (low + high) / 2;
  const remaining = catalog
    .filter((p) => !inBracket.some((item) => item.id === p.id))
    .sort((a, b) => {
      const distA = Math.abs(getPhonePrice(a, currency) - mid);
      const distB = Math.abs(getPhonePrice(b, currency) - mid);
      if (Math.abs(distA - distB) < (currency === 'INR' ? 4000 : 50)) {
        return scorePhone(b) - scorePhone(a);
      }
      return distA - distB;
    });

  return [...inBracket, ...remaining].slice(0, limitCount);
}

export interface CartTotals {
  subtotal: number;
  discount: number;
  tax: number;
  shippingFee: number;
  freeDeliveryQualified: boolean;
  total: number;
  appliedPromoLabel: string | null;
}

export function calculateCartTotals(
  items: CartItem[],
  currency: CurrencyCode,
  promoCodeInput: string
): CartTotals {
  const subtotal = items.reduce((sum, item) => {
    const unit = currency === 'INR' ? item.unitPriceInr : item.unitPriceUsd;
    return sum + unit * item.quantity;
  }, 0);

  const normalizedPromo = promoCodeInput.trim().toUpperCase();
  const promo = PROMO_CODES[normalizedPromo];

  let discount = 0;
  let appliedPromoLabel: string | null = null;
  if (promo && subtotal > 0) {
    appliedPromoLabel = promo.label;
    if (promo.rate > 0) {
      discount = Math.round(subtotal * promo.rate);
    } else if (currency === 'INR' && promo.flatInr) {
      discount = Math.min(subtotal, promo.flatInr);
    } else if (currency === 'USD' && promo.flatUsd) {
      discount = Math.min(subtotal, promo.flatUsd);
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discount);
  // Prices in India are tax-inclusive GST breakdown (shown as 18% included or 8% US sales tax)
  const taxRate = currency === 'INR' ? 0.05 : 0.08;
  const tax = Math.round(discountedSubtotal * taxRate);
  const freeThreshold = currency === 'INR' ? 15000 : 180;
  const freeDeliveryQualified = subtotal === 0 || subtotal >= freeThreshold;
  const shippingFee = freeDeliveryQualified ? 0 : currency === 'INR' ? 199 : 15;
  const total = discountedSubtotal + tax + shippingFee;

  return {
    subtotal,
    discount,
    tax,
    shippingFee,
    freeDeliveryQualified,
    total,
    appliedPromoLabel,
  };
}

export interface CodEligibilityResult {
  eligible: boolean;
  reason: string;
}

export function checkCodEligibility(
  total: number,
  currency: CurrencyCode,
  postalCode: string
): CodEligibilityResult {
  const trimmedZip = postalCode.trim();
  const maxCodLimit = currency === 'INR' ? 60000 : 750;

  if (!trimmedZip) {
    return {
      eligible: false,
      reason: 'Enter your delivery PIN / ZIP code above to check Cash on Delivery availability.',
    };
  }

  const validPostal = /^[0-9A-Za-z\-\s]{4,10}$/.test(trimmedZip);
  if (!validPostal) {
    return {
      eligible: false,
      reason: 'Postal code format looks invalid. Please enter a valid 5–6 digit PIN or ZIP code.',
    };
  }

  if (total > maxCodLimit) {
    return {
      eligible: false,
      reason: `Cash on Delivery is capped at ${formatPrice(maxCodLimit, currency)} for insured transit. Please use Online Payment for this order.`,
    };
  }

  return {
    eligible: true,
    reason: `Eligible for Cash on Delivery at ${trimmedZip}. Pay via cash or UPI at your doorstep.`,
  };
}

export function generateOrderCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i++) {
    suffix += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `PM-${suffix}`;
}

export function getEstimatedDeliveryLabel(): string {
  const date = new Date();
  date.setDate(date.getDate() + 3);
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function buildInvoiceText(order: {
  orderCode: string;
  createdAtLabel: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: {
    street: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  items: OrderLineItem[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  currency: CurrencyCode;
  paymentMethod: 'online' | 'cod';
  paymentDetail: string;
  estimatedDelivery: string;
}): string {
  const lines = [
    '====================================================',
    'PHONEMATCH AI — OFFICIAL TAX INVOICE',
    '====================================================',
    `Order ID:           ${order.orderCode}`,
    `Order Date:         ${order.createdAtLabel}`,
    `Estimated Delivery: ${order.estimatedDelivery}`,
    `Payment Method:     ${order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment'} (${order.paymentDetail})`,
    '----------------------------------------------------',
    'SHIP TO:',
    `${order.customerName}`,
    `${order.shippingAddress.street}`,
    `${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.postalCode}`,
    `${order.shippingAddress.country}`,
    `Phone: ${order.customerPhone} | Email: ${order.customerEmail}`,
    '----------------------------------------------------',
    'ITEMS:',
    ...order.items.map(
      (item) =>
        `• ${item.brand} ${item.name} (${item.variantLabel}, ${item.colorName}) x${item.quantity} — ${formatPrice(
          item.unitPrice * item.quantity,
          order.currency
        )}`
    ),
    '----------------------------------------------------',
    `Subtotal:  ${formatPrice(order.subtotal, order.currency)}`,
    `Discount: -${formatPrice(order.discount, order.currency)}`,
    `Est. Tax:  ${formatPrice(order.tax, order.currency)}`,
    `TOTAL:     ${formatPrice(order.total, order.currency)}`,
    '====================================================',
    'Thank you for choosing PhoneMatch AI.',
  ];
  return lines.join('\n');
}
