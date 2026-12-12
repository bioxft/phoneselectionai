import { useState } from 'react';
import {
  ArrowLeft,
  Download,
  Heart,
  History,
  LogOut,
  MapPin,
  Package,
  Plus,
  Trash2,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  CurrencyCode,
  OrderRecord,
  OrderStatus,
  Phone,
  PriorityMode,
  SearchHistoryItem,
  ShippingAddress,
} from '../types/phone';
import { buildInvoiceText, formatPrice, getDisplayPhoneName, getPhonePrice } from '../utils/recommender';
import { PhoneImage } from './PhoneImage';

interface UserDashboardProps {
  activeTab: 'wishlist' | 'searches' | 'orders' | 'addresses';
  onTabChange: (tab: 'wishlist' | 'searches' | 'orders' | 'addresses') => void;
  user: User | null;
  onGoogleSignIn: () => void;
  onSignOut: () => void;
  onBack: () => void;
  catalog: Phone[];
  currency: CurrencyCode;
  wishlistIds: string[];
  onToggleWishlist: (phoneId: string) => void;
  onSelectPhone: (phone: Phone) => void;
  onQuickAddToCart: (phone: Phone) => void;
  searchHistory: SearchHistoryItem[];
  onReplaySearch: (min: number, max: number, curr: CurrencyCode, priority: PriorityMode) => void;
  orders: OrderRecord[];
  onAdvanceOrderStatus: (orderId: string, nextStatus: OrderStatus) => void;
  savedAddresses: ShippingAddress[];
  onSaveAddresses: (addresses: ShippingAddress[]) => Promise<void>;
}

const TRACKING_STEPS: OrderStatus[] = ['Confirmed', 'Processing', 'Shipped', 'Delivered'];

export function UserDashboard({
  activeTab,
  onTabChange,
  user,
  onGoogleSignIn,
  onSignOut,
  onBack,
  catalog,
  currency,
  wishlistIds,
  onToggleWishlist,
  onSelectPhone,
  onQuickAddToCart,
  searchHistory,
  onReplaySearch,
  orders,
  onAdvanceOrderStatus,
  savedAddresses,
  onSaveAddresses,
}: UserDashboardProps) {
  const [newAddrLabel, setNewAddrLabel] = useState('Home');
  const [newAddrName, setNewAddrName] = useState(user?.displayName || '');
  const [newAddrPhone, setNewAddrPhone] = useState('');
  const [newAddrStreet, setNewAddrStreet] = useState('');
  const [newAddrCity, setNewAddrCity] = useState('');
  const [newAddrState, setNewAddrState] = useState('');
  const [newAddrZip, setNewAddrZip] = useState('');
  const [newAddrCountry, setNewAddrCountry] = useState('India');
  const [addrSaving, setAddrSaving] = useState(false);

  const wishlistedPhones = catalog.filter((p) => wishlistIds.includes(p.id));

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAddrStreet.trim() || !newAddrCity.trim() || !newAddrZip.trim()) return;
    setAddrSaving(true);
    try {
      const next: ShippingAddress[] = [
        ...savedAddresses,
        {
          id: `addr_${Date.now()}`,
          label: newAddrLabel.trim() || 'Home',
          fullName: newAddrName.trim() || user?.displayName || 'Customer',
          phone: newAddrPhone.trim() || '9999999999',
          street: newAddrStreet.trim(),
          city: newAddrCity.trim(),
          state: newAddrState.trim() || 'State',
          postalCode: newAddrZip.trim(),
          country: newAddrCountry.trim() || 'India',
        },
      ].slice(0, 5);
      await onSaveAddresses(next);
      setNewAddrStreet('');
      setNewAddrCity('');
      setNewAddrState('');
      setNewAddrZip('');
    } finally {
      setAddrSaving(false);
    }
  };

  const handleDeleteAddress = async (addrId: string) => {
    await onSaveAddresses(savedAddresses.filter((a) => a.id !== addrId));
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

  return (
    <main className="py-8 sm:py-12">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100 mb-6 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to PhoneMatch Store</span>
        </button>

        {/* Account Header Card */}
        <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          {user ? (
            <>
              <div className="flex items-center gap-4">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName || 'User Avatar'}
                    referrerPolicy="no-referrer"
                    className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-zinc-700"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[#2563EB] text-white font-display text-xl font-bold flex items-center justify-center">
                    {(user.displayName || 'U').charAt(0).toUpperCase()}
                  </div>
                )}
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-zinc-100">
                    {user.displayName || 'PhoneMatch Member'}
                  </h1>
                  <p className="text-sm text-slate-500 dark:text-zinc-400">{user.email}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="h-10 px-4 rounded-lg border border-slate-200 dark:border-zinc-800 text-sm font-medium text-slate-700 dark:text-zinc-300 inline-flex items-center gap-2 hover:bg-slate-50 dark:hover:bg-zinc-900 self-start sm:self-auto cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <>
              <div>
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-zinc-100">
                  Your PhoneMatch AI Account
                </h1>
                <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1">
                  Sign in with Google to sync your saved phones, AI budget searches, shipping addresses, and order tracking across devices.
                </p>
              </div>
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="h-11 px-5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer"
              >
                Continue with Google
              </button>
            </>
          )}
        </div>

        {/* Dashboard Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 overflow-x-auto mb-8">
          {[
            { id: 'wishlist' as const, label: `Saved Phones (${wishlistedPhones.length})`, Icon: Heart },
            { id: 'searches' as const, label: `AI Searches (${searchHistory.length})`, Icon: History },
            { id: 'orders' as const, label: `Orders & Tracking (${orders.length})`, Icon: Package },
            { id: 'addresses' as const, label: `Addresses (${savedAddresses.length})`, Icon: MapPin },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onTabChange(id)}
              className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === id
                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* Tab 1: Wishlist */}
        {activeTab === 'wishlist' && (
          <div>
            {wishlistedPhones.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center text-sm text-slate-500 dark:text-zinc-400">
                No phones saved yet. Tap the heart icon on any smartphone to add it here.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {wishlistedPhones.map((phone) => (
                  <div
                    key={phone.id}
                    className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-5 flex flex-col justify-between"
                  >
                    <div>
                      <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-zinc-900 mb-3">
                        <PhoneImage src={phone.imageUrl} alt={phone.name} className="w-full h-full object-cover" />
                      </div>
                      <div className="text-xs text-slate-500 dark:text-zinc-400">{phone.brand}</div>
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100">
                        {phone.name}
                      </h3>
                      <div className="font-mono text-base font-bold text-slate-900 dark:text-zinc-100 mt-1 tabular-nums">
                        {formatPrice(getPhonePrice(phone, currency), currency)}
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(phone.id)}
                        className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectPhone(phone)}
                          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium cursor-pointer"
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickAddToCart(phone)}
                          className="h-9 px-3 rounded-lg bg-[#2563EB] text-white text-xs font-medium cursor-pointer"
                        >
                          Add to Bag
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Past AI Searches */}
        {activeTab === 'searches' && (
          <div className="space-y-3">
            {searchHistory.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center text-sm text-slate-500 dark:text-zinc-400">
                Run an AI Budget Match on the homepage to record your recommendation history here.
              </div>
            ) : (
              searchHistory.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-xs text-slate-500 dark:text-zinc-400">
                      {item.createdAtLabel} · Priority: {item.priority.replace('-', ' ')}
                    </div>
                    <div className="font-display text-base font-semibold text-slate-900 dark:text-zinc-100 mt-0.5 tabular-nums">
                      Budget {formatPrice(item.minBudget, item.currency)} – {formatPrice(item.maxBudget, item.currency)} → Top Pick: {item.winnerName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onReplaySearch(item.minBudget, item.maxBudget, item.currency, item.priority)}
                    className="h-9 px-4 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-semibold text-slate-900 dark:text-zinc-100 hover:border-[#2563EB] cursor-pointer"
                  >
                    Re-run Match
                  </button>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab 3: Orders & Live Tracking */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center text-sm text-slate-500 dark:text-zinc-400">
                No orders placed yet. Add a smartphone to your bag and complete checkout to track shipments here.
              </div>
            ) : (
              orders.map((order) => {
                const currentIdx = TRACKING_STEPS.indexOf(order.status);
                const nextStatus =
                  currentIdx >= 0 && currentIdx < TRACKING_STEPS.length - 1
                    ? TRACKING_STEPS[currentIdx + 1]
                    : null;

                return (
                  <article
                    key={order.id}
                    className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-zinc-800">
                      <div>
                        <div className="font-mono text-xs font-semibold text-[#2563EB]">
                          Order #{order.orderCode}
                        </div>
                        <div className="text-sm text-slate-600 dark:text-zinc-400 mt-0.5">
                          Placed {order.createdAtLabel} · {order.paymentDetail} · Est. Delivery {order.estimatedDelivery}
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono text-lg font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                          {formatPrice(order.total, order.currency)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleDownloadInvoice(order)}
                          className="h-9 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Invoice</span>
                        </button>
                      </div>
                    </div>

                    {/* Items */}
                    <div className="py-3 space-y-1.5 text-sm">
                      {order.items.map((item, idx) => (
                        <div key={`${item.phoneId}-${idx}`} className="flex justify-between">
                          <span className="text-slate-800 dark:text-zinc-200">
                            {getDisplayPhoneName(item.brand, item.name)} ({item.variantLabel}, {item.colorName}) × {item.quantity}
                          </span>
                          <span className="font-mono text-slate-600 dark:text-zinc-400 tabular-nums">
                            {formatPrice(item.unitPrice * item.quantity, order.currency)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Live 4-Step Tracking Stepper */}
                    <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800">
                      <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                          Live Shipment Tracking · {order.status}
                        </span>
                        {nextStatus && (
                          <button
                            type="button"
                            onClick={() => onAdvanceOrderStatus(order.id, nextStatus)}
                            className="text-xs font-medium text-[#2563EB] hover:underline cursor-pointer"
                          >
                            Simulate Carrier Update → {nextStatus}
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-4 gap-2">
                        {TRACKING_STEPS.map((step, idx) => {
                          const completed = idx <= currentIdx;
                          return (
                            <div key={step} className="space-y-1.5">
                              <div
                                className={`h-2 rounded-full ${
                                  completed ? 'bg-[#2563EB]' : 'bg-slate-200 dark:bg-zinc-800'
                                }`}
                              />
                              <div
                                className={`text-xs font-medium ${
                                  completed
                                    ? 'text-slate-900 dark:text-zinc-100'
                                    : 'text-slate-400 dark:text-zinc-500'
                                }`}
                              >
                                {step}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </article>
                );
              })
            )}
          </div>
        )}

        {/* Tab 4: Saved Addresses */}
        {activeTab === 'addresses' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              {savedAddresses.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center text-sm text-slate-500 dark:text-zinc-400">
                  No saved addresses yet. Add a shipping address for one-click checkout auto-fill.
                </div>
              ) : (
                savedAddresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-5 flex items-start justify-between gap-4"
                  >
                    <div>
                      <div className="text-xs font-semibold text-[#2563EB] uppercase">{addr.label}</div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100 mt-1">
                        {addr.fullName} · {addr.phone}
                      </div>
                      <div className="text-sm text-slate-600 dark:text-zinc-400 mt-0.5">
                        {addr.street}, {addr.city}, {addr.state} {addr.postalCode}, {addr.country}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(addr.id)}
                      aria-label={`Delete ${addr.label} address`}
                      className="p-2 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-5">
              <form
                onSubmit={handleAddAddress}
                className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6 space-y-3"
              >
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100">
                  Add Shipping Address
                </h2>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="Label (Home / Work)"
                    value={newAddrLabel}
                    onChange={(e) => setNewAddrLabel(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Recipient Name"
                    value={newAddrName}
                    onChange={(e) => setNewAddrName(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm"
                    required
                  />
                </div>
                <input
                  type="tel"
                  placeholder="Phone Number"
                  value={newAddrPhone}
                  onChange={(e) => setNewAddrPhone(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm"
                  required
                />
                <input
                  type="text"
                  placeholder="Street Address"
                  value={newAddrStreet}
                  onChange={(e) => setNewAddrStreet(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm"
                  required
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="City"
                    value={newAddrCity}
                    onChange={(e) => setNewAddrCity(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm"
                    required
                  />
                  <input
                    type="text"
                    placeholder="State"
                    value={newAddrState}
                    onChange={(e) => setNewAddrState(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm"
                    required
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    placeholder="PIN / ZIP Code"
                    value={newAddrZip}
                    onChange={(e) => setNewAddrZip(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm font-mono"
                    required
                  />
                  <input
                    type="text"
                    placeholder="Country"
                    value={newAddrCountry}
                    onChange={(e) => setNewAddrCountry(e.target.value)}
                    className="h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm"
                    required
                  />
                </div>
                <button
                  type="submit"
                  disabled={addrSaving}
                  className="w-full h-10 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{addrSaving ? 'Saving...' : 'Save Address'}</span>
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
