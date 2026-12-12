import { useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { BudgetFinderHero } from './components/BudgetFinderHero';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { CompareModal } from './components/CompareModal';
import { Navbar, type ActiveSection } from './components/Navbar';
import { ProductCatalog } from './components/ProductCatalog';
import { ProductDetailView } from './components/ProductDetailView';
import { RecommendationResults } from './components/RecommendationResults';
import { UserDashboard } from './components/UserDashboard';
import { PHONES_CATALOG } from './data/phones';
import {
  addSearchHistoryEntry,
  auth,
  createFirestoreOrder,
  ensureUserProfile,
  fetchSearchHistory,
  fetchUserOrders,
  fetchWishlistIds,
  saveUserAddresses,
  setWishlistItem,
  signInWithGoogle,
  signOutUser,
  updateFirestoreOrderStatus,
} from './firebase';
import type {
  CartItem,
  CurrencyCode,
  OrderRecord,
  OrderStatus,
  Phone,
  PriorityMode,
  RecommendationResponse,
  SearchHistoryItem,
  ShippingAddress,
} from './types/phone';
import { BUDGET_LIMITS, getDisplayPhoneName } from './utils/recommender';

const LS_CART_KEY = 'phonematch_cart_v1';
const LS_WISHLIST_KEY = 'phonematch_wishlist_v1';
const LS_SEARCHES_KEY = 'phonematch_searches_v1';
const LS_ORDERS_KEY = 'phonematch_orders_v1';
const LS_THEME_KEY = 'phonematch_theme_v1';

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = localStorage.getItem(LS_THEME_KEY);
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [currency, setCurrency] = useState<CurrencyCode>('INR');
  const [minBudget, setMinBudget] = useState<number>(BUDGET_LIMITS.INR.defaultMin);
  const [maxBudget, setMaxBudget] = useState<number>(BUDGET_LIMITS.INR.defaultMax);
  const [priority, setPriority] = useState<PriorityMode>('all-rounder');

  const [activeView, setActiveView] = useState<ActiveSection>('home');
  const [dashboardTab, setDashboardTab] = useState<'wishlist' | 'searches' | 'orders' | 'addresses'>('wishlist');
  const [selectedPhone, setSelectedPhone] = useState<Phone | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [recommendation, setRecommendation] = useState<RecommendationResponse | null>(null);

  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);

  const [cartOpen, setCartOpen] = useState(false);
  const [cartItems, setCartItems] = useState<CartItem[]>(() => readJsonStorage(LS_CART_KEY, []));
  const [promoCode, setPromoCode] = useState('');

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => readJsonStorage(LS_WISHLIST_KEY, []));
  const [searchHistory, setSearchHistory] = useState<SearchHistoryItem[]>(() =>
    readJsonStorage(LS_SEARCHES_KEY, [])
  );
  const [orders, setOrders] = useState<OrderRecord[]>(() => readJsonStorage(LS_ORDERS_KEY, []));
  const [savedAddresses, setSavedAddresses] = useState<ShippingAddress[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem(LS_THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(LS_CART_KEY, JSON.stringify(cartItems));
  }, [cartItems]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LS_WISHLIST_KEY, JSON.stringify(wishlistIds));
    }
  }, [wishlistIds, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LS_SEARCHES_KEY, JSON.stringify(searchHistory));
    }
  }, [searchHistory, user]);

  useEffect(() => {
    if (!user) {
      localStorage.setItem(LS_ORDERS_KEY, JSON.stringify(orders));
    }
  }, [orders, user]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (currentUser) {
        try {
          const [profile, remoteWishlist, remoteSearches, remoteOrders] = await Promise.all([
            ensureUserProfile(currentUser, currency),
            fetchWishlistIds(currentUser.uid),
            fetchSearchHistory(currentUser.uid),
            fetchUserOrders(currentUser.uid),
          ]);
          setSavedAddresses(profile.savedAddresses);
          setWishlistIds(remoteWishlist);
          setSearchHistory(remoteSearches);
          setOrders(remoteOrders);
        } catch (err) {
          console.error('Failed to hydrate user Firestore state:', err);
        }
      } else {
        setSavedAddresses([]);
        setWishlistIds(readJsonStorage(LS_WISHLIST_KEY, []));
        setSearchHistory(readJsonStorage(LS_SEARCHES_KEY, []));
        setOrders(readJsonStorage(LS_ORDERS_KEY, []));
      }
    });
    return unsub;
  }, []);

  const handleCurrencyChange = (next: CurrencyCode) => {
    if (next === currency) return;
    setCurrency(next);
    const limits = BUDGET_LIMITS[next];
    setMinBudget(limits.defaultMin);
    setMaxBudget(limits.defaultMax);
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthNotice(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In could not complete.';
      setAuthNotice(msg);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
  };

  const runAiRecommendation = async (
    targetMin = minBudget,
    targetMax = maxBudget,
    targetCurrency = currency,
    targetPriority = priority
  ) => {
    setIsAnalyzing(true);
    setAiError(null);
    setActiveView('home');

    setTimeout(() => {
      document.getElementById('results-section')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);

    try {
      const res = await fetch('/api/recommend', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          minBudget: targetMin,
          maxBudget: targetMax,
          currency: targetCurrency,
          priority: targetPriority,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to generate smartphone recommendation.');
      }

      const rec = data as RecommendationResponse;
      setRecommendation(rec);

      const winnerPhone = PHONES_CATALOG.find((p) => p.id === rec.winner.phoneId) || PHONES_CATALOG[0];

      if (authReady && user) {
        try {
          const saved = await addSearchHistoryEntry(user.uid, {
            minBudget: targetMin,
            maxBudget: targetMax,
            currency: targetCurrency,
            priority: targetPriority,
            winnerPhoneId: winnerPhone.id,
            winnerName: getDisplayPhoneName(winnerPhone.brand, winnerPhone.name),
          });
          setSearchHistory((prev) => [saved, ...prev].slice(0, 15));
        } catch (err) {
          console.error('Search history save skipped:', err);
        }
      } else {
        const localEntry: SearchHistoryItem = {
          id: `srch_${Date.now()}`,
          minBudget: targetMin,
          maxBudget: targetMax,
          currency: targetCurrency,
          priority: targetPriority,
          winnerPhoneId: winnerPhone.id,
          winnerName: getDisplayPhoneName(winnerPhone.brand, winnerPhone.name),
          createdAtLabel: 'Just now',
        };
        setSearchHistory((prev) => [localEntry, ...prev].slice(0, 15));
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'AI analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleToggleWishlist = async (phoneId: string) => {
    const currentlySaved = wishlistIds.includes(phoneId);
    const next = currentlySaved
      ? wishlistIds.filter((id) => id !== phoneId)
      : [...wishlistIds, phoneId];
    setWishlistIds(next);

    if (user) {
      try {
        await setWishlistItem(user.uid, phoneId, !currentlySaved);
      } catch (err) {
        console.error('Wishlist Firestore sync failed:', err);
      }
    }
  };

  const handleToggleCompare = (phoneId: string) => {
    setCompareIds((prev) => {
      if (prev.includes(phoneId)) {
        return prev.filter((id) => id !== phoneId);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), phoneId];
      }
      return [...prev, phoneId];
    });
  };

  const handleAddToCart = (phone: Phone, variantId?: string, colorName?: string) => {
    const variant = phone.variants.find((v) => v.id === variantId) || phone.variants[0];
    const color = phone.colors.find((c) => c.name === colorName) || phone.colors[0];
    const itemKey = `${phone.id}__${variant.id}__${color.name}`;

    setCartItems((prev) => {
      const existing = prev.find((i) => i.id === itemKey);
      if (existing) {
        return prev.map((i) =>
          i.id === itemKey ? { ...i, quantity: Math.min(10, i.quantity + 1) } : i
        );
      }
      return [
        ...prev,
        {
          id: itemKey,
          phoneId: phone.id,
          name: phone.name,
          brand: phone.brand,
          imageUrl: phone.imageUrl,
          variantId: variant.id,
          variantLabel: variant.label,
          colorName: color.name,
          colorHex: color.hex,
          unitPriceInr: variant.priceInr,
          unitPriceUsd: variant.priceUsd,
          quantity: 1,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleUpdateCartQuantity = (itemId: string, delta: number) => {
    setCartItems((prev) =>
      prev
        .map((item) =>
          item.id === itemId ? { ...item, quantity: item.quantity + delta } : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveCartItem = (itemId: string) => {
    setCartItems((prev) => prev.filter((item) => item.id !== itemId));
  };

  const handlePlaceOrder = async (
    orderPayload: Omit<OrderRecord, 'id' | 'userId' | 'createdAtLabel'>,
    addressToSave: ShippingAddress | null
  ): Promise<OrderRecord> => {
    let created: OrderRecord;
    if (user) {
      created = await createFirestoreOrder(user.uid, orderPayload);
      if (addressToSave) {
        const exists = savedAddresses.some(
          (a) => a.street === addressToSave.street && a.postalCode === addressToSave.postalCode
        );
        if (!exists) {
          const nextAddrs = [addressToSave, ...savedAddresses].slice(0, 5);
          await saveUserAddresses(user.uid, nextAddrs);
          setSavedAddresses(nextAddrs);
        }
      }
    } else {
      created = {
        ...orderPayload,
        id: `ord_local_${Date.now()}`,
        userId: 'guest',
        createdAtLabel: new Date().toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        }),
      };
    }

    setOrders((prev) => [created, ...prev]);
    setCartItems([]);
    setPromoCode('');
    return created;
  };

  const handleAdvanceOrderStatus = async (orderId: string, nextStatus: OrderStatus) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: nextStatus } : o))
    );
    if (user && !orderId.startsWith('ord_local_')) {
      try {
        await updateFirestoreOrderStatus(orderId, nextStatus);
      } catch (err) {
        console.error('Order status update failed:', err);
      }
    }
  };

  const handleSaveAddresses = async (addresses: ShippingAddress[]) => {
    setSavedAddresses(addresses);
    if (user) {
      await saveUserAddresses(user.uid, addresses);
    }
  };

  const handleNavigate = (view: ActiveSection, anchorId?: string) => {
    setActiveView(view);
    if (view !== 'detail') setSelectedPhone(null);
    if (anchorId) {
      setTimeout(() => {
        if (anchorId === 'top') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const comparePhones = PHONES_CATALOG.filter((p) => compareIds.includes(p.id));
  const totalCartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8FAFC] text-[#0F172A] dark:bg-[#09090B] dark:text-[#F4F4F5]">
      <Navbar
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
        cartCount={totalCartCount}
        onOpenCart={() => setCartOpen(true)}
        compareCount={compareIds.length}
        onOpenCompare={() => setCompareOpen(true)}
        user={user}
        authLoading={authLoading}
        onGoogleSignIn={handleGoogleSignIn}
        activeView={activeView}
        onNavigate={handleNavigate}
      />

      {authNotice && (
        <div className="bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900/60 px-4 py-2 text-center text-xs text-amber-800 dark:text-amber-300">
          {authNotice}
        </div>
      )}

      <div className="flex-1">
        {activeView === 'home' && (
          <main>
            <BudgetFinderHero
              currency={currency}
              onChangeCurrency={handleCurrencyChange}
              minBudget={minBudget}
              maxBudget={maxBudget}
              onChangeMinBudget={setMinBudget}
              onChangeMaxBudget={setMaxBudget}
              priority={priority}
              onChangePriority={setPriority}
              onFindBestPhone={() => runAiRecommendation()}
              isAnalyzing={isAnalyzing}
            />

            <RecommendationResults
              isAnalyzing={isAnalyzing}
              error={aiError}
              onRetry={() => runAiRecommendation()}
              recommendation={recommendation}
              catalog={PHONES_CATALOG}
              currency={currency}
              minBudget={minBudget}
              maxBudget={maxBudget}
              priority={priority}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onOpenCompare={() => setCompareOpen(true)}
              onSelectPhone={(phone) => {
                setSelectedPhone(phone);
                setActiveView('detail');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onQuickAddToCart={(phone) => handleAddToCart(phone)}
            />

            <ProductCatalog
              catalog={PHONES_CATALOG}
              currency={currency}
              wishlistIds={wishlistIds}
              onToggleWishlist={handleToggleWishlist}
              compareIds={compareIds}
              onToggleCompare={handleToggleCompare}
              onSelectPhone={(phone) => {
                setSelectedPhone(phone);
                setActiveView('detail');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onQuickAddToCart={(phone) => handleAddToCart(phone)}
            />
          </main>
        )}

        {activeView === 'detail' && selectedPhone && (
          <ProductDetailView
            phone={selectedPhone}
            currency={currency}
            user={user}
            isWishlisted={wishlistIds.includes(selectedPhone.id)}
            isCompared={compareIds.includes(selectedPhone.id)}
            onBack={() => handleNavigate('home')}
            onToggleWishlist={handleToggleWishlist}
            onToggleCompare={handleToggleCompare}
            onAddToCart={handleAddToCart}
            onGoogleSignIn={handleGoogleSignIn}
          />
        )}

        {activeView === 'checkout' && (
          <CheckoutView
            items={cartItems}
            currency={currency}
            promoCode={promoCode}
            user={user}
            savedAddresses={savedAddresses}
            onBack={() => handleNavigate('home')}
            onGoogleSignIn={handleGoogleSignIn}
            onPlaceOrder={handlePlaceOrder}
            onFinishToDashboard={() => {
              setDashboardTab('orders');
              handleNavigate('dashboard');
            }}
          />
        )}

        {activeView === 'dashboard' && (
          <UserDashboard
            activeTab={dashboardTab}
            onTabChange={setDashboardTab}
            user={user}
            onGoogleSignIn={handleGoogleSignIn}
            onSignOut={handleSignOut}
            onBack={() => handleNavigate('home')}
            catalog={PHONES_CATALOG}
            currency={currency}
            wishlistIds={wishlistIds}
            onToggleWishlist={handleToggleWishlist}
            onSelectPhone={(phone) => {
              setSelectedPhone(phone);
              setActiveView('detail');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onQuickAddToCart={(phone) => handleAddToCart(phone)}
            searchHistory={searchHistory}
            onReplaySearch={(min, max, curr, prio) => {
              setCurrency(curr);
              setMinBudget(min);
              setMaxBudget(max);
              setPriority(prio);
              runAiRecommendation(min, max, curr, prio);
            }}
            orders={orders}
            onAdvanceOrderStatus={handleAdvanceOrderStatus}
            savedAddresses={savedAddresses}
            onSaveAddresses={handleSaveAddresses}
          />
        )}
      </div>

      <footer className="border-t border-slate-200 dark:border-zinc-800 py-8 bg-white dark:bg-[#09090B]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 dark:text-zinc-400">
          <div>
            <span className="font-display font-semibold text-slate-900 dark:text-zinc-100">PhoneMatch AI</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>Precision Smartphone Matching &amp; Direct Retail</span>
          </div>
          <div className="flex items-center gap-6">
            <button type="button" onClick={() => handleNavigate('home', 'finder-section')} className="hover:text-slate-900 dark:hover:text-zinc-100 cursor-pointer">
              AI Finder
            </button>
            <button type="button" onClick={() => handleNavigate('home', 'catalog-section')} className="hover:text-slate-900 dark:hover:text-zinc-100 cursor-pointer">
              Catalog
            </button>
            <button type="button" onClick={() => handleNavigate('dashboard')} className="hover:text-slate-900 dark:hover:text-zinc-100 cursor-pointer">
              Dashboard
            </button>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cartItems}
        currency={currency}
        promoCode={promoCode}
        onApplyPromoCode={setPromoCode}
        onUpdateQuantity={handleUpdateCartQuantity}
        onRemoveItem={handleRemoveCartItem}
        onProceedToCheckout={() => {
          setCartOpen(false);
          setActiveView('checkout');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <CompareModal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        phones={comparePhones}
        currency={currency}
        onRemovePhone={(id) => setCompareIds((prev) => prev.filter((x) => x !== id))}
        onSelectPhone={(phone) => {
          setSelectedPhone(phone);
          setActiveView('detail');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onAddToCart={(phone) => handleAddToCart(phone)}
      />
    </div>
  );
}
