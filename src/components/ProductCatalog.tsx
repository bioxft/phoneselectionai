import { useMemo, useState } from 'react';
import { Check, GitCompare, Heart, Search, ShoppingBag } from 'lucide-react';
import type { CurrencyCode, Phone, PhoneTier } from '../types/phone';
import { formatPrice, getDisplayPhoneName, getPhonePrice } from '../utils/recommender';
import { PhoneImage } from './PhoneImage';

interface ProductCatalogProps {
  catalog: Phone[];
  currency: CurrencyCode;
  wishlistIds: string[];
  onToggleWishlist: (phoneId: string) => void;
  compareIds: string[];
  onToggleCompare: (phoneId: string) => void;
  onSelectPhone: (phone: Phone) => void;
  onQuickAddToCart: (phone: Phone) => void;
}

const TIER_FILTERS: Array<{ id: 'all' | PhoneTier; label: string }> = [
  { id: 'all', label: 'All Tiers' },
  { id: 'budget', label: 'Budget' },
  { id: 'mid-range', label: 'Mid-Range' },
  { id: 'flagship-killer', label: 'Flagship-Killer' },
  { id: 'ultra-flagship', label: 'Ultra-Flagship' },
];

export function ProductCatalog({
  catalog,
  currency,
  wishlistIds,
  onToggleWishlist,
  compareIds,
  onToggleCompare,
  onSelectPhone,
  onQuickAddToCart,
}: ProductCatalogProps) {
  const [tierFilter, setTierFilter] = useState<'all' | PhoneTier>('all');
  const [brandFilter, setBrandFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const brands = useMemo(() => {
    const unique = Array.from(new Set(catalog.map((p) => p.brand))).sort();
    return ['All', ...unique];
  }, [catalog]);

  const filteredPhones = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((phone) => {
      if (tierFilter !== 'all' && phone.tier !== tierFilter) return false;
      if (brandFilter !== 'All' && phone.brand !== brandFilter) return false;
      if (q) {
        const hay = `${phone.brand} ${phone.name} ${phone.specs.processor} ${phone.tagline}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [catalog, tierFilter, brandFilter, searchQuery]);

  return (
    <section id="catalog-section" className="scroll-mt-20 py-12 sm:py-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-zinc-400">
              Curated Storefront · {catalog.length} Verified Models
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-100 mt-1">
              Explore Smartphones by Tier
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <label htmlFor="catalog-search" className="sr-only">
                Search smartphones
              </label>
              <input
                id="catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search model or chip..."
                className="h-10 pl-9 pr-3 w-52 sm:w-60 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            {/* Brand Select */}
            <label htmlFor="brand-filter" className="sr-only">
              Filter by brand
            </label>
            <select
              id="brand-filter"
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-sm text-slate-800 dark:text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              {brands.map((b) => (
                <option key={b} value={b}>
                  {b === 'All' ? 'All Brands' : b}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Tier Segmented Tabs */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 overflow-x-auto mb-8">
          {TIER_FILTERS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTierFilter(t.id)}
              className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tierFilter === t.id
                  ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs'
                  : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Product Grid */}
        {filteredPhones.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-12 text-center">
            <p className="text-sm font-medium text-slate-700 dark:text-zinc-300">
              No smartphones match your current filter criteria.
            </p>
            <button
              type="button"
              onClick={() => {
                setTierFilter('all');
                setBrandFilter('All');
                setSearchQuery('');
              }}
              className="mt-4 px-4 py-2 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {filteredPhones.map((phone) => {
              const price = getPhonePrice(phone, currency);
              const isSaved = wishlistIds.includes(phone.id);
              const isCompared = compareIds.includes(phone.id);
              const overallAvg = (
                (phone.scores.display +
                  phone.scores.performance +
                  phone.scores.camera +
                  phone.scores.battery +
                  phone.scores.value) /
                5
              ).toFixed(1);

              return (
                <article
                  key={phone.id}
                  className="group rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] overflow-hidden flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <div>
                    {/* 4:3 Image Frame */}
                    <div className="relative aspect-[4/3] bg-slate-100 dark:bg-zinc-900 overflow-hidden">
                      <button
                        type="button"
                        onClick={() => onSelectPhone(phone)}
                        aria-label={`View details for ${getDisplayPhoneName(phone.brand, phone.name)}`}
                        className="w-full h-full block cursor-pointer"
                      >
                        <PhoneImage
                          src={phone.imageUrl}
                          alt={getDisplayPhoneName(phone.brand, phone.name)}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleWishlist(phone.id)}
                        aria-label={isSaved ? `Remove ${phone.name} from wishlist` : `Save ${phone.name} to wishlist`}
                        className={`absolute top-3 right-3 w-9 h-9 rounded-full border backdrop-blur-md flex items-center justify-center transition-colors cursor-pointer ${
                          isSaved
                            ? 'bg-red-500 border-red-500 text-white'
                            : 'bg-white/85 dark:bg-zinc-900/85 border-slate-200/80 dark:border-zinc-700 text-slate-700 dark:text-zinc-200 hover:text-red-500'
                        }`}
                      >
                        <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    {/* Clean Unboxed Metadata */}
                    <div className="p-5 pb-3">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
                        <span className="uppercase tracking-wider font-medium truncate">
                          {phone.brand} · {phone.tier.replace('-', ' ')}
                        </span>
                        <span className="font-mono font-medium tabular-nums shrink-0">
                          {overallAvg}/10
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onSelectPhone(phone)}
                        className="mt-1.5 text-left block w-full cursor-pointer"
                      >
                        <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100 group-hover:text-[#2563EB] dark:group-hover:text-blue-400 transition-colors">
                          {phone.name}
                        </h3>
                      </button>

                      <p className="mt-1 text-xs text-slate-600 dark:text-zinc-400 line-clamp-2 leading-relaxed">
                        {phone.tagline}
                      </p>

                      {/* Color swatches row */}
                      <div className="mt-3 flex items-center gap-1.5">
                        {phone.colors.map((c) => (
                          <span
                            key={c.name}
                            title={c.name}
                            className="w-3.5 h-3.5 rounded-full border border-slate-300 dark:border-zinc-700"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                        <span className="text-xs text-slate-500 dark:text-zinc-400 ml-1 truncate">
                          {phone.variants[0].label}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Price & Actions Baseline */}
                  <div className="px-5 pb-5 pt-3 border-t border-slate-100 dark:border-zinc-800/80 flex items-center justify-between gap-2">
                    <div className="font-mono text-lg font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                      {formatPrice(price, currency)}
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleCompare(phone.id)}
                        aria-label={`Compare ${phone.name}`}
                        className={`h-9 px-2.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 transition-colors cursor-pointer ${
                          isCompared
                            ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400'
                            : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-100'
                        }`}
                      >
                        {isCompared ? <Check className="w-3.5 h-3.5" /> : <GitCompare className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onQuickAddToCart(phone)}
                        className="h-9 px-3.5 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#2563EB] dark:hover:bg-[#2563EB] dark:hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Add to Bag</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
