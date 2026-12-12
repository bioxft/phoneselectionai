export type CurrencyCode = 'INR' | 'USD';

export type PriorityMode =
  | 'all-rounder'
  | 'pro-camera'
  | 'heavy-gaming'
  | 'battery-beast'
  | 'compact-clean';

export type PhoneTier = 'budget' | 'mid-range' | 'flagship-killer' | 'ultra-flagship';

export interface PhoneVariant {
  id: string;
  label: string;
  ramGb: number;
  storageGb: number;
  priceInr: number;
  priceUsd: number;
}

export interface PhoneColor {
  name: string;
  hex: string;
}

export interface PhoneScores {
  display: number;
  performance: number;
  camera: number;
  battery: number;
  value: number;
}

export interface PhoneSpecs {
  display: string;
  processor: string;
  rearCamera: string;
  frontCamera: string;
  battery: string;
  charging: string;
  os: string;
  softwareYears: string;
  connectivity: string;
  build: string;
  dimensions: string;
  weightGrams: number;
  antutuScore: number;
  geekbenchMulti: number;
  cameraRankScore: number;
}

export interface SeedReview {
  id: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  dateLabel: string;
  verifiedPurchase: boolean;
}

export interface Phone {
  id: string;
  name: string;
  brand: string;
  tier: PhoneTier;
  tagline: string;
  imageUrl: string;
  galleryStyle: 'titanium' | 'glyph' | 'ultra' | 'gaming' | 'compact';
  basePriceInr: number;
  basePriceUsd: number;
  variants: PhoneVariant[];
  colors: PhoneColor[];
  scores: PhoneScores;
  specs: PhoneSpecs;
  pros: string[];
  cons: string[];
  bestFor: PriorityMode[];
  releaseYear: number;
  inStock: boolean;
  seedReviews: SeedReview[];
}

export interface WinnerRecommendation {
  phoneId: string;
  verdictHeadline: string;
  verdictExplanation: string;
  categoryReasons: {
    display: string;
    performance: string;
    camera: string;
    battery: string;
    software: string;
  };
  scores: PhoneScores;
  pros: string[];
  cons: string[];
}

export interface RunnerUpRecommendation {
  phoneId: string;
  tagline: string;
  whyRunnerUp: string;
  scores: PhoneScores;
  pros: string[];
  cons: string[];
}

export interface RecommendationResponse {
  winner: WinnerRecommendation;
  runnersUp: RunnerUpRecommendation[];
  analysisSummary: string;
  budgetBracketLabel: string;
}

export interface CartItem {
  id: string;
  phoneId: string;
  name: string;
  brand: string;
  imageUrl: string;
  variantId: string;
  variantLabel: string;
  colorName: string;
  colorHex: string;
  unitPriceInr: number;
  unitPriceUsd: number;
  quantity: number;
}

export interface ShippingAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  street: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
}

export type OrderStatus = 'Confirmed' | 'Processing' | 'Shipped' | 'Delivered';

export interface OrderLineItem {
  phoneId: string;
  name: string;
  brand: string;
  variantLabel: string;
  colorName: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderRecord {
  id: string;
  orderCode: string;
  userId: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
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
  promoCode: string;
  paymentMethod: 'online' | 'cod';
  paymentDetail: string;
  status: OrderStatus;
  estimatedDelivery: string;
  createdAtLabel: string;
}

export interface SearchHistoryItem {
  id: string;
  minBudget: number;
  maxBudget: number;
  currency: CurrencyCode;
  priority: PriorityMode;
  winnerPhoneId: string;
  winnerName: string;
  createdAtLabel: string;
}

export interface PhoneReviewItem {
  id: string;
  phoneId: string;
  userId: string;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  dateLabel: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}
