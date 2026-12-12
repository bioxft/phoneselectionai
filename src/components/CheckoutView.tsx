import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Download,
  Smartphone,
  Wallet,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CartItem,
  CurrencyCode,
  OrderRecord,
  ShippingAddress,
} from '../types/phone';
import {
  buildInvoiceText,
  calculateCartTotals,
  checkCodEligibility,
  formatPrice,
  generateOrderCode,
  getDisplayPhoneName,
  getEstimatedDeliveryLabel,
} from '../utils/recommender';

interface CheckoutViewProps {
  items: CartItem[];
  currency: CurrencyCode;
  promoCode: string;
  user: User | null;
  savedAddresses: ShippingAddress[];
  onBack: () => void;
  onGoogleSignIn: () => void;
  onPlaceOrder: (order: Omit<OrderRecord, 'id' | 'userId' | 'createdAtLabel'>, saveAddress: ShippingAddress | null) => Promise<OrderRecord>;
  onFinishToDashboard: () => void;
}

type OnlineMethod = 'UPI' | 'Credit / Debit Card' | 'Net Banking' | 'Digital Wallet';

export function CheckoutView({
  items,
  currency,
  promoCode,
  user,
  savedAddresses,
  onBack,
  onGoogleSignIn,
  onPlaceOrder,
  onFinishToDashboard,
}: CheckoutViewProps) {
  const [fullName, setFullName] = useState(user?.displayName || '');
  const [email, setEmail] = useState(user?.email || '');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState(currency === 'INR' ? 'India' : 'United States');
  const [saveAddressChecked, setSaveAddressChecked] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState<'online' | 'cod'>('online');
  const [onlineChannel, setOnlineChannel] = useState<OnlineMethod>('UPI');
  const [upiId, setUpiId] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [bankName, setBankName] = useState('HDFC Bank');
  const [walletName, setWalletName] = useState('Apple Pay / GPay');

  const [codChecked, setCodChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (user) {
      if (!fullName && user.displayName) setFullName(user.displayName);
      if (!email && user.email) setEmail(user.email);
    }
  }, [user, fullName, email]);

  useEffect(() => {
    if (savedAddresses.length > 0 && !street) {
      const first = savedAddresses[0];
      setFullName(first.fullName);
      setPhone(first.phone);
      setStreet(first.street);
      setCity(first.city);
      setStateName(first.state);
      setPostalCode(first.postalCode);
      setCountry(first.country);
    }
  }, [savedAddresses, street]);

  const totals = calculateCartTotals(items, currency, promoCode);
  const codStatus = checkCodEligibility(totals.total, currency, postalCode);

  const applySavedAddress = (addr: ShippingAddress) => {
    setFullName(addr.fullName);
    setPhone(addr.phone);
    setStreet(addr.street);
    setCity(addr.city);
    setStateName(addr.state);
    setPostalCode(addr.postalCode);
    setCountry(addr.country);
  };

  const handleDownloadInvoice = (order: OrderRecord) => {
    const content = buildInvoiceText(order);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `PhoneMatch-Invoice-${order.orderCode}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (items.length === 0) {
      setFormError('Your shopping bag is empty.');
      return;
    }

    if (
      fullName.trim().length < 2 ||
      email.trim().length < 5 ||
      phone.trim().length < 7 ||
      street.trim().length < 3 ||
      city.trim().length < 2 ||
      stateName.trim().length < 2 ||
      postalCode.trim().length < 3
    ) {
      setFormError('Please fill in all required shipping contact and address fields.');
      return;
    }

    if (paymentMethod === 'cod' && !codStatus.eligible) {
      setFormError(codStatus.reason);
      return;
    }

    if (paymentMethod === 'online') {
      if (onlineChannel === 'UPI' && !upiId.includes('@')) {
        setFormError('Please enter a valid UPI ID (e.g. name@okaxis) or select another method.');
        return;
      }
      if (onlineChannel === 'Credit / Debit Card' && cardLast4.replace(/\D/g, '').length < 12) {
        setFormError('Please enter a valid 16-digit card number.');
        return;
      }
    }

    setSubmitting(true);
    try {
      const paymentDetail =
        paymentMethod === 'cod'
          ? 'Cash on Delivery'
          : onlineChannel === 'UPI'
          ? `UPI (${upiId.trim()})`
          : onlineChannel === 'Credit / Debit Card'
          ? `Card •••• ${cardLast4.replace(/\D/g, '').slice(-4)}`
          : onlineChannel === 'Net Banking'
          ? `Net Banking (${bankName})`
          : `Wallet (${walletName})`;

      const newOrderPayload: Omit<OrderRecord, 'id' | 'userId' | 'createdAtLabel'> = {
        orderCode: generateOrderCode(),
        customerName: fullName.trim(),
        customerPhone: phone.trim(),
        customerEmail: email.trim(),
        shippingAddress: {
          street: street.trim(),
          city: city.trim(),
          state: stateName.trim(),
          postalCode: postalCode.trim(),
          country: country.trim() || 'India',
        },
        items: items.map((item) => ({
          phoneId: item.phoneId,
          name: item.name,
          brand: item.brand,
          variantLabel: item.variantLabel,
          colorName: item.colorName,
          quantity: item.quantity,
          unitPrice: currency === 'INR' ? item.unitPriceInr : item.unitPriceUsd,
        })),
        subtotal: totals.subtotal,
        discount: totals.discount,
        tax: totals.tax,
        total: totals.total,
        currency,
        promoCode: promoCode.trim().toUpperCase(),
        paymentMethod,
        paymentDetail,
        status: 'Confirmed',
        estimatedDelivery: getEstimatedDeliveryLabel(),
      };

      const addrToSave: ShippingAddress | null =
        user && saveAddressChecked
          ? {
              id: `addr_${Date.now()}`,
              label: 'Primary',
              fullName: fullName.trim(),
              phone: phone.trim(),
              street: street.trim(),
              city: city.trim(),
              state: stateName.trim(),
              postalCode: postalCode.trim(),
              country: country.trim() || 'India',
            }
          : null;

      const created = await onPlaceOrder(newOrderPayload, addrToSave);
      setConfirmedOrder(created);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Order submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="py-12">
        <div className="max-w-2xl mx-auto px-4 sm:px-6">
          <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-8">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-6 h-6" />
            </div>

            <p className="text-xs font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Order #{confirmedOrder.orderCode} Confirmed
            </p>
            <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-zinc-100 mt-1">
              Thank you, {confirmedOrder.customerName.split(' ')[0]}.
            </h1>
            <p className="text-sm text-slate-600 dark:text-zinc-400 mt-2">
              Your order is confirmed and scheduled for insured delivery by{' '}
              <strong className="text-slate-900 dark:text-zinc-100">{confirmedOrder.estimatedDelivery}</strong>.
            </p>

            <div className="mt-6 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/60 p-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Order Reference</span>
                <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                  {confirmedOrder.orderCode}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Payment</span>
                <span className="font-medium text-slate-900 dark:text-zinc-100">
                  {confirmedOrder.paymentDetail}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-zinc-400">Shipping To</span>
                <span className="text-right text-slate-800 dark:text-zinc-200">
                  {confirmedOrder.shippingAddress.street}, {confirmedOrder.shippingAddress.city}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200 dark:border-zinc-800 flex justify-between font-semibold">
                <span className="text-slate-900 dark:text-zinc-100">Total Paid / Due</span>
                <span className="font-mono text-slate-900 dark:text-zinc-100 tabular-nums">
                  {formatPrice(confirmedOrder.total, confirmedOrder.currency)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => handleDownloadInvoice(confirmedOrder)}
                className="h-11 px-5 rounded-xl border border-slate-200 dark:border-zinc-800 text-sm font-medium text-slate-900 dark:text-zinc-100 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Download Invoice Summary</span>
              </button>
              <button
                type="button"
                onClick={onFinishToDashboard}
                className="h-11 px-6 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold cursor-pointer"
              >
                Track Order in Dashboard
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="py-8 sm:py-12">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Store</span>
        </button>

        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-zinc-100">
            Secure Checkout
          </h1>
          {!user && (
            <button
              type="button"
              onClick={onGoogleSignIn}
              className="h-10 px-4 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold text-slate-800 dark:text-zinc-200 hover:border-[#2563EB] cursor-pointer"
            >
              Continue with Google for Auto-Fill &amp; Order Sync
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left: Shipping & Payment */}
          <div className="lg:col-span-7 space-y-6">
            {/* Saved Address Picker */}
            {savedAddresses.length > 0 && (
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-5">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 mb-3">
                  Saved Shipping Addresses
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => applySavedAddress(addr)}
                      className="p-3 rounded-xl border border-slate-200 dark:border-zinc-800 text-left hover:border-[#2563EB] transition-colors cursor-pointer"
                    >
                      <div className="text-xs font-semibold text-[#2563EB]">{addr.label}</div>
                      <div className="text-sm font-medium text-slate-900 dark:text-zinc-100 mt-0.5">
                        {addr.fullName}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                        {addr.street}, {addr.city} {addr.postalCode}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Shipping Address Form */}
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100">
                1. Shipping Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="chk-name" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                    Full Name
                  </label>
                  <input
                    id="chk-name"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Aarav Sharma"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label htmlFor="chk-phone" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                    Mobile Number
                  </label>
                  <input
                    id="chk-phone"
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="chk-email" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                  Email Address (for Invoice)
                </label>
                <input
                  id="chk-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                />
              </div>

              <div>
                <label htmlFor="chk-street" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                  Street Address &amp; Apartment
                </label>
                <input
                  id="chk-street"
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder="42 Indiranagar 100ft Road"
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="chk-city" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                    City
                  </label>
                  <input
                    id="chk-city"
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="Bengaluru"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label htmlFor="chk-state" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                    State / Region
                  </label>
                  <input
                    id="chk-state"
                    type="text"
                    required
                    value={stateName}
                    onChange={(e) => setStateName(e.target.value)}
                    placeholder="Karnataka"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label htmlFor="chk-zip" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                    PIN / Postal Code
                  </label>
                  <input
                    id="chk-zip"
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => {
                      setPostalCode(e.target.value);
                      setCodChecked(false);
                    }}
                    placeholder="560038"
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm font-mono text-slate-900 dark:text-zinc-100"
                  />
                </div>
              </div>

              {user && (
                <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-zinc-400 pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={saveAddressChecked}
                    onChange={(e) => setSaveAddressChecked(e.target.checked)}
                    className="rounded border-slate-300 text-[#2563EB]"
                  />
                  <span>Save this address to my PhoneMatch AI profile</span>
                </label>
              )}
            </div>

            {/* Payment Method Section */}
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100">
                2. Payment Method
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('online')}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    paymentMethod === 'online'
                      ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    <CreditCard className="w-4 h-4 text-[#2563EB]" />
                    <span>Online Payment</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                    UPI, Credit/Debit Cards, Net Banking &amp; Wallets
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cod')}
                  className={`p-4 rounded-xl border text-left transition-colors cursor-pointer ${
                    paymentMethod === 'cod'
                      ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40'
                      : 'border-slate-200 dark:border-zinc-800'
                  }`}
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                    <Banknote className="w-4 h-4 text-[#2563EB]" />
                    <span>Cash on Delivery (COD)</span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-zinc-400 mt-1">
                    Pay with cash or doorstep UPI upon delivery
                  </p>
                </button>
              </div>

              {paymentMethod === 'online' ? (
                <div className="pt-2 space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {(
                      [
                        { id: 'UPI', Icon: Smartphone },
                        { id: 'Credit / Debit Card', Icon: CreditCard },
                        { id: 'Net Banking', Icon: Building2 },
                        { id: 'Digital Wallet', Icon: Wallet },
                      ] as const
                    ).map(({ id, Icon }) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setOnlineChannel(id)}
                        className={`p-2.5 rounded-lg border text-xs font-medium flex flex-col items-center gap-1.5 cursor-pointer ${
                          onlineChannel === id
                            ? 'border-[#2563EB] bg-blue-50/60 dark:bg-blue-950/30 text-[#2563EB] dark:text-blue-400'
                            : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        <span className="text-center leading-tight">{id}</span>
                      </button>
                    ))}
                  </div>

                  {onlineChannel === 'UPI' && (
                    <div>
                      <label htmlFor="upi-input" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                        UPI ID / VPA
                      </label>
                      <input
                        id="upi-input"
                        type="text"
                        value={upiId}
                        onChange={(e) => setUpiId(e.target.value)}
                        placeholder="username@okaxis"
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                      />
                    </div>
                  )}

                  {onlineChannel === 'Credit / Debit Card' && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="sm:col-span-2">
                        <label htmlFor="card-num" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                          Card Number
                        </label>
                        <input
                          id="card-num"
                          type="text"
                          value={cardLast4}
                          onChange={(e) => setCardLast4(e.target.value)}
                          placeholder="4242 4242 4242 4242"
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm font-mono text-slate-900 dark:text-zinc-100"
                        />
                      </div>
                      <div>
                        <label htmlFor="card-exp" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                          Expiry (MM/YY)
                        </label>
                        <input
                          id="card-exp"
                          type="text"
                          placeholder="09/29"
                          className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm font-mono text-slate-900 dark:text-zinc-100"
                        />
                      </div>
                    </div>
                  )}

                  {onlineChannel === 'Net Banking' && (
                    <div>
                      <label htmlFor="bank-select" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                        Select Bank
                      </label>
                      <select
                        id="bank-select"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                      >
                        <option value="HDFC Bank">HDFC Bank</option>
                        <option value="ICICI Bank">ICICI Bank</option>
                        <option value="State Bank of India">State Bank of India</option>
                        <option value="Axis Bank">Axis Bank</option>
                        <option value="Chase / US Clearing">Chase / US Clearing</option>
                      </select>
                    </div>
                  )}

                  {onlineChannel === 'Digital Wallet' && (
                    <div>
                      <label htmlFor="wallet-select" className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1">
                        Choose Wallet
                      </label>
                      <select
                        id="wallet-select"
                        value={walletName}
                        onChange={(e) => setWalletName(e.target.value)}
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                      >
                        <option value="Apple Pay / GPay">Google Pay / Apple Pay</option>
                        <option value="Amazon Pay">Amazon Pay</option>
                        <option value="PhonePe Wallet">PhonePe Wallet</option>
                      </select>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                      Instant Cash on Delivery Eligibility Check
                    </span>
                    <button
                      type="button"
                      onClick={() => setCodChecked(true)}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium cursor-pointer"
                    >
                      Verify PIN / ZIP
                    </button>
                  </div>
                  <p
                    className={`text-xs ${
                      codStatus.eligible
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {codChecked || postalCode
                      ? codStatus.reason
                      : 'Enter your PIN / ZIP code in Shipping Details and click Verify.'}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5 lg:sticky lg:top-24">
            <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6 space-y-4">
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100">
                Order Summary
              </h2>

              <div className="divide-y divide-slate-100 dark:divide-zinc-800">
                {items.map((item) => {
                  const unit = currency === 'INR' ? item.unitPriceInr : item.unitPriceUsd;
                  return (
                    <div key={item.id} className="py-3 flex justify-between gap-3 text-sm">
                      <div>
                        <div className="font-medium text-slate-900 dark:text-zinc-100">
                          {getDisplayPhoneName(item.brand, item.name)} × {item.quantity}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-zinc-400">
                          {item.variantLabel} · {item.colorName}
                        </div>
                      </div>
                      <div className="font-mono font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
                        {formatPrice(unit * item.quantity, currency)}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-zinc-800 space-y-2 text-xs text-slate-600 dark:text-zinc-400">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatPrice(totals.subtotal, currency)}</span>
                </div>
                {totals.discount > 0 && (
                  <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                    <span>Promo Discount</span>
                    <span className="font-mono tabular-nums">−{formatPrice(totals.discount, currency)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Taxes &amp; Insured Transit</span>
                  <span className="font-mono tabular-nums">{formatPrice(totals.tax + totals.shippingFee, currency)}</span>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-zinc-800 flex justify-between items-baseline">
                <span className="text-sm font-semibold text-slate-900 dark:text-zinc-100">Total Payable</span>
                <span className="font-mono text-2xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                  {formatPrice(totals.total, currency)}
                </span>
              </div>

              {formError && (
                <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
                  {formError}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || items.length === 0 || (paymentMethod === 'cod' && !codStatus.eligible)}
                className="w-full h-12 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold transition-colors disabled:opacity-50 cursor-pointer"
              >
                {submitting
                  ? 'Confirming Order...'
                  : paymentMethod === 'cod'
                  ? `Confirm COD Order · ${formatPrice(totals.total, currency)}`
                  : `Pay & Place Order · ${formatPrice(totals.total, currency)}`}
              </button>
            </div>
          </div>
        </form>
      </div>
    </main>
  );
}
