import { useState } from 'react';
import { Minus, Plus, ShoppingBag, Tag, Trash2, Truck, X } from 'lucide-react';
import type { CartItem, CurrencyCode } from '../types/phone';
import { calculateCartTotals, formatPrice } from '../utils/recommender';
import { PhoneImage } from './PhoneImage';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  currency: CurrencyCode;
  promoCode: string;
  onApplyPromoCode: (code: string) => void;
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onProceedToCheckout: () => void;
}

export function CartDrawer({
  open,
  onClose,
  items,
  currency,
  promoCode,
  onApplyPromoCode,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  const [promoInput, setPromoInput] = useState(promoCode);
  const [promoNotice, setPromoNotice] = useState<string | null>(null);

  if (!open) return null;

  const totals = calculateCartTotals(items, currency, promoCode);

  const handlePromoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = promoInput.trim().toUpperCase();
    onApplyPromoCode(code);
    if (!code) {
      setPromoNotice(null);
      return;
    }
    const testTotals = calculateCartTotals(items, currency, code);
    if (testTotals.appliedPromoLabel) {
      setPromoNotice(`Applied: ${testTotals.appliedPromoLabel}`);
    } else {
      setPromoNotice('Invalid code. Try MATCH10 or FLAGSHIP5.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Shopping Bag"
        className="w-full max-w-md h-full bg-white dark:bg-[#121216] border-l border-slate-200 dark:border-zinc-800 flex flex-col"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-[#2563EB]" />
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-zinc-100">
              Your Bag ({items.reduce((s, i) => s + i.quantity, 0)})
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-9 h-9 rounded-lg border border-slate-200 dark:border-zinc-800 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <ShoppingBag className="w-10 h-10 text-slate-300 dark:text-zinc-700 mb-3" />
              <p className="text-sm font-medium text-slate-800 dark:text-zinc-200">
                Your shopping bag is empty.
              </p>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1 max-w-xs">
                Use the AI Budget Finder or browse our catalog to add a smartphone.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {totals.freeDeliveryQualified && (
                <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2.5 flex items-center gap-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-300">
                  <Truck className="w-4 h-4 shrink-0" />
                  <span>Free Insured Express Delivery unlocked on this order</span>
                </div>
              )}

              {items.map((item) => {
                const unitPrice = currency === 'INR' ? item.unitPriceInr : item.unitPriceUsd;
                return (
                  <div
                    key={item.id}
                    className="flex gap-3.5 pb-4 border-b border-slate-100 dark:border-zinc-800"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-slate-100 dark:bg-zinc-900 shrink-0">
                      <PhoneImage
                        src={item.imageUrl}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs text-slate-500 dark:text-zinc-400">{item.brand}</div>
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 truncate">
                            {item.name}
                          </h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemoveItem(item.id)}
                          aria-label={`Remove ${item.name} from bag`}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        {item.variantLabel} · {item.colorName}
                      </div>

                      <div className="mt-2.5 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-lg border border-slate-200 dark:border-zinc-800">
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, -1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-mono font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => onUpdateQuantity(item.id, 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-slate-600 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="font-mono text-sm font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
                          {formatPrice(unitPrice * item.quantity, currency)}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}

              {/* Promo Code Form */}
              <form onSubmit={handlePromoSubmit} className="pt-2">
                <label
                  htmlFor="promo-code-input"
                  className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5"
                >
                  Promo Code (Try MATCH10 or FLAGSHIP5)
                </label>
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      id="promo-code-input"
                      type="text"
                      value={promoInput}
                      onChange={(e) => setPromoInput(e.target.value)}
                      placeholder="MATCH10"
                      className="w-full h-10 pl-8 pr-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-xs font-mono uppercase text-slate-900 dark:text-zinc-100"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-10 px-4 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-zinc-100 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
                  >
                    Apply
                  </button>
                </div>
                {promoNotice && (
                  <p className="mt-1.5 text-xs text-slate-600 dark:text-zinc-400">{promoNotice}</p>
                )}
              </form>
            </div>
          )}
        </div>

        {/* Footer Totals & Checkout */}
        {items.length > 0 && (
          <div className="px-6 py-5 border-t border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60 space-y-2.5">
            <div className="flex justify-between text-xs text-slate-600 dark:text-zinc-400">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatPrice(totals.subtotal, currency)}</span>
            </div>
            {totals.discount > 0 && (
              <div className="flex justify-between text-xs text-emerald-700 dark:text-emerald-400">
                <span>Promo Discount ({promoCode.toUpperCase()})</span>
                <span className="font-mono tabular-nums">−{formatPrice(totals.discount, currency)}</span>
              </div>
            )}
            <div className="flex justify-between text-xs text-slate-600 dark:text-zinc-400">
              <span>Estimated Taxes &amp; Fees</span>
              <span className="font-mono tabular-nums">{formatPrice(totals.tax, currency)}</span>
            </div>
            <div className="flex justify-between text-xs text-slate-600 dark:text-zinc-400">
              <span>Delivery</span>
              <span className="font-mono tabular-nums">
                {totals.shippingFee === 0 ? 'FREE' : formatPrice(totals.shippingFee, currency)}
              </span>
            </div>
            <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 flex justify-between items-baseline">
              <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Total</span>
              <span className="font-mono text-xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                {formatPrice(totals.total, currency)}
              </span>
            </div>

            <button
              type="button"
              onClick={onProceedToCheckout}
              className="w-full h-11 mt-2 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
