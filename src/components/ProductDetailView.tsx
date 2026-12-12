import { useEffect, useState } from 'react';
import { ArrowLeft, Check, GitCompare, Heart, ShieldCheck, ShoppingBag, Star, Truck } from 'lucide-react';
import type { User } from 'firebase/auth';
import { createPhoneReview, fetchReviewsForPhone } from '../firebase';
import type { CurrencyCode, Phone, PhoneReviewItem } from '../types/phone';
import { formatPrice, getDisplayPhoneName } from '../utils/recommender';
import { PhoneImage } from './PhoneImage';

interface ProductDetailViewProps {
  phone: Phone;
  currency: CurrencyCode;
  user: User | null;
  isWishlisted: boolean;
  isCompared: boolean;
  onBack: () => void;
  onToggleWishlist: (phoneId: string) => void;
  onToggleCompare: (phoneId: string) => void;
  onAddToCart: (phone: Phone, variantId: string, colorName: string) => void;
  onGoogleSignIn: () => void;
}

export function ProductDetailView({
  phone,
  currency,
  user,
  isWishlisted,
  isCompared,
  onBack,
  onToggleWishlist,
  onToggleCompare,
  onAddToCart,
  onGoogleSignIn,
}: ProductDetailViewProps) {
  const [selectedVariantId, setSelectedVariantId] = useState(phone.variants[0].id);
  const [selectedColor, setSelectedColor] = useState(phone.colors[0]);
  const [activeGalleryTab, setActiveGalleryTab] = useState<'studio' | 'display' | 'optics'>('studio');
  const [addedFeedback, setAddedFeedback] = useState(false);

  const [liveReviews, setLiveReviews] = useState<PhoneReviewItem[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedVariantId(phone.variants[0].id);
    setSelectedColor(phone.colors[0]);
    setActiveGalleryTab('studio');
  }, [phone]);

  useEffect(() => {
    let active = true;
    fetchReviewsForPhone(phone.id)
      .then((items) => {
        if (active) setLiveReviews(items);
      })
      .catch(() => {
        // Seed reviews remain visible if Firestore read is unavailable
      });
    return () => {
      active = false;
    };
  }, [phone.id]);

  const variant = phone.variants.find((v) => v.id === selectedVariantId) || phone.variants[0];
  const price = currency === 'INR' ? variant.priceInr : variant.priceUsd;

  const handleAdd = () => {
    onAddToCart(phone, variant.id, selectedColor.name);
    setAddedFeedback(true);
    setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (reviewTitle.trim().length < 2 || reviewComment.trim().length < 5) {
      setReviewError('Please enter a short headline and at least 5 characters for your review.');
      return;
    }
    setReviewSubmitting(true);
    setReviewError(null);
    try {
      const created = await createPhoneReview(
        user.uid,
        user.displayName || user.email?.split('@')[0] || 'Verified Buyer',
        phone.id,
        reviewRating,
        reviewTitle,
        reviewComment
      );
      setLiveReviews((prev) => [created, ...prev]);
      setReviewTitle('');
      setReviewComment('');
      setReviewRating(5);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to post review.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const allReviews = [
    ...liveReviews,
    ...phone.seedReviews.map((r) => ({
      id: r.id,
      phoneId: phone.id,
      userId: 'seed',
      authorName: r.authorName,
      rating: r.rating,
      title: r.title,
      comment: r.comment,
      verifiedPurchase: r.verifiedPurchase,
      dateLabel: r.dateLabel,
    })),
  ];

  const specItems: Array<{ label: string; value: string }> = [
    { label: 'Display Panel', value: phone.specs.display },
    { label: 'Processor & Silicon', value: phone.specs.processor },
    { label: 'Memory & Storage', value: variant.label },
    { label: 'Rear Camera Array', value: phone.specs.rearCamera },
    { label: 'Front Selfie Camera', value: phone.specs.frontCamera },
    { label: 'Battery Capacity', value: phone.specs.battery },
    { label: 'Charging Architecture', value: phone.specs.charging },
    { label: 'Operating System', value: phone.specs.os },
    { label: 'Software Support', value: phone.specs.softwareYears },
    { label: 'Connectivity & IP', value: phone.specs.connectivity },
    { label: 'Materials & Build', value: phone.specs.build },
    { label: 'Dimensions & Weight', value: `${phone.specs.dimensions} · ${phone.specs.weightGrams}g` },
  ];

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

        {/* Contiguous PDP Split: Sticky Gallery Left, Purchase Module Right */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Gallery */}
          <div className="lg:col-span-6 lg:sticky lg:top-24">
            <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-900 flex items-center justify-center">
              {activeGalleryTab === 'studio' && (
                <PhoneImage
                  src={phone.imageUrl}
                  alt={`${getDisplayPhoneName(phone.brand, phone.name)} in ${selectedColor.name}`}
                  className="w-full h-full object-cover"
                />
              )}

              {activeGalleryTab === 'display' && (
                <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-zinc-900 dark:to-zinc-950">
                  <div
                    className="w-44 h-80 rounded-[28px] border-[5px] shadow-xl flex flex-col justify-between p-4 bg-white dark:bg-zinc-950"
                    style={{ borderColor: selectedColor.hex }}
                  >
                    <div className="w-12 h-3 rounded-full bg-slate-900 dark:bg-zinc-800 mx-auto" />
                    <div className="text-center">
                      <div className="text-[11px] font-mono uppercase text-slate-400">Display Spec</div>
                      <div className="mt-1 font-display text-sm font-semibold text-slate-900 dark:text-zinc-100">
                        {phone.specs.display.split(',')[0]}
                      </div>
                      <div className="mt-1 text-xs text-[#2563EB] font-medium">
                        {phone.scores.display.toFixed(1)} / 10 Score
                      </div>
                    </div>
                    <div className="w-14 h-1 rounded-full bg-slate-300 dark:bg-zinc-700 mx-auto" />
                  </div>
                </div>
              )}

              {activeGalleryTab === 'optics' && (
                <div className="w-full h-full flex items-center justify-center p-8 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-zinc-900 dark:to-zinc-950">
                  <div
                    className="w-48 h-80 rounded-[28px] border-2 shadow-xl p-5 flex flex-col justify-between"
                    style={{
                      backgroundColor: selectedColor.hex,
                      borderColor: 'rgba(255,255,255,0.2)',
                    }}
                  >
                    <div className="w-24 h-24 rounded-2xl bg-black/75 border border-white/20 p-3 grid grid-cols-2 gap-2">
                      <div className="rounded-full bg-zinc-800 border border-zinc-600" />
                      <div className="rounded-full bg-zinc-800 border border-zinc-600" />
                      <div className="rounded-full bg-zinc-800 border border-zinc-600" />
                      <div className="w-3 h-3 rounded-full bg-amber-200/80 m-auto" />
                    </div>
                    <div className="bg-black/60 backdrop-blur-sm rounded-xl p-3 text-white">
                      <div className="text-[10px] font-mono uppercase text-zinc-300">Camera Optics</div>
                      <div className="text-xs font-medium mt-0.5 line-clamp-2">{phone.specs.rearCamera}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Gallery View Switcher */}
            <div className="mt-4 grid grid-cols-3 gap-3">
              {[
                { id: 'studio' as const, label: 'Studio Hardware' },
                { id: 'display' as const, label: 'Display & Bezels' },
                { id: 'optics' as const, label: `${selectedColor.name} Finish` },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveGalleryTab(tab.id)}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                    activeGalleryTab === tab.id
                      ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400'
                      : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] text-slate-700 dark:text-zinc-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Right Contiguous Purchase Module */}
          <div className="lg:col-span-6">
            <div className="text-xs font-medium text-slate-500 dark:text-zinc-400 uppercase tracking-wider">
              {phone.brand} · {phone.tier.replace('-', ' ')} · {phone.releaseYear}
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-bold text-slate-900 dark:text-zinc-100 mt-1">
              {phone.name}
            </h1>
            <p className="mt-2 text-base text-slate-600 dark:text-zinc-400 leading-relaxed">
              {phone.tagline}
            </p>

            <div className="mt-5 flex items-baseline gap-4">
              <div className="font-mono text-3xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                {formatPrice(price, currency)}
              </div>
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                In Stock · Free Express Delivery
              </span>
            </div>

            {/* Storage / RAM Variant Selector */}
            <div className="mt-6">
              <span className="block text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-2.5">
                Memory &amp; Storage Variant
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {phone.variants.map((v) => {
                  const vPrice = currency === 'INR' ? v.priceInr : v.priceUsd;
                  const active = v.id === variant.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40'
                          : 'border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] hover:border-slate-300 dark:hover:border-zinc-700'
                      }`}
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                        {v.label}
                      </div>
                      <div className="text-xs font-mono text-slate-500 dark:text-zinc-400 mt-0.5 tabular-nums">
                        {formatPrice(vPrice, currency)}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Color Swatches */}
            <div className="mt-6">
              <div className="flex items-center justify-between mb-2.5">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  Finish Color
                </span>
                <span className="text-xs font-medium text-slate-800 dark:text-zinc-200">
                  {selectedColor.name}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {phone.colors.map((c) => {
                  const active = c.name === selectedColor.name;
                  return (
                    <button
                      key={c.name}
                      type="button"
                      onClick={() => setSelectedColor(c)}
                      aria-label={`Select color ${c.name}`}
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2563EB] bg-blue-50/60 dark:bg-blue-950/30 text-slate-900 dark:text-zinc-100'
                          : 'border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400'
                      }`}
                    >
                      <span
                        className="w-4 h-4 rounded-full border border-slate-300 dark:border-zinc-600"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span>{c.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Buy CTA + Wishlist + Compare */}
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleAdd}
                className="flex-1 min-w-[200px] h-12 px-6 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                {addedFeedback ? <Check className="w-4 h-4" /> : <ShoppingBag className="w-4 h-4" />}
                <span>{addedFeedback ? 'Added to Shopping Bag' : `Add to Bag · ${formatPrice(price, currency)}`}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(phone.id)}
                aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                className={`h-12 px-4 rounded-xl border inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                  isWishlisted
                    ? 'border-red-500 bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400'
                    : 'border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                }`}
              >
                <Heart className={`w-4 h-4 ${isWishlisted ? 'fill-current' : ''}`} />
                <span>{isWishlisted ? 'Saved' : 'Save'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleCompare(phone.id)}
                className={`h-12 px-4 rounded-xl border inline-flex items-center gap-2 text-sm font-medium transition-colors cursor-pointer ${
                  isCompared
                    ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/30 text-[#2563EB] dark:text-blue-400'
                    : 'border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                }`}
              >
                <GitCompare className="w-4 h-4" />
                <span>{isCompared ? 'In Compare' : 'Compare'}</span>
              </button>
            </div>

            {/* Fulfillment Guarantees */}
            <div className="mt-6 grid grid-cols-2 gap-3 text-xs text-slate-600 dark:text-zinc-400 border-t border-slate-200 dark:border-zinc-800 pt-5">
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-[#2563EB]" />
                <span>3-Day Insured Express Delivery</span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#2563EB]" />
                <span>1-Year Official Brand Warranty</span>
              </div>
            </div>

            {/* Benchmarks Quick Strip */}
            <div className="mt-6 grid grid-cols-3 gap-3 rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-4">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">AnTuTu v10</div>
                <div className="font-mono text-base font-bold text-slate-900 dark:text-zinc-100 tabular-nums mt-0.5">
                  {(phone.specs.antutuScore / 1000000).toFixed(2)}M
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">Geekbench Multi</div>
                <div className="font-mono text-base font-bold text-slate-900 dark:text-zinc-100 tabular-nums mt-0.5">
                  {phone.specs.geekbenchMulti.toLocaleString('en-US')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-zinc-400">Optics Index</div>
                <div className="font-mono text-base font-bold text-slate-900 dark:text-zinc-100 tabular-nums mt-0.5">
                  {phone.specs.cameraRankScore} pts
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full Technical Specification Sheet */}
        <section className="mt-14 pt-10 border-t border-slate-200 dark:border-zinc-800">
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-zinc-100 mb-6">
            Full Technical Specifications
          </h2>
          <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] divide-y divide-slate-200 dark:divide-zinc-800">
            {specItems.map((item) => (
              <div key={item.label} className="grid grid-cols-1 sm:grid-cols-12 px-5 py-3.5 gap-2">
                <div className="sm:col-span-4 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                  {item.label}
                </div>
                <div className="sm:col-span-8 text-sm text-slate-900 dark:text-zinc-100">
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Verified User Reviews */}
        <section className="mt-14 pt-10 border-t border-slate-200 dark:border-zinc-800">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-zinc-100">
                Verified Owner Reviews
              </h2>
              <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
                {allReviews.length} review{allReviews.length === 1 ? '' : 's'} for {phone.name}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              {allReviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-zinc-400">
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">
                      {rev.authorName} · Verified Buyer
                    </span>
                    <span>{rev.dateLabel}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-2 text-amber-500">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <Star
                        key={idx}
                        className={`w-3.5 h-3.5 ${idx < rev.rating ? 'fill-current' : 'text-slate-300 dark:text-zinc-700'}`}
                      />
                    ))}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100 mt-2">
                    {rev.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1 leading-relaxed">
                    {rev.comment}
                  </p>
                </article>
              ))}
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6">
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100">
                  Write a Review
                </h3>
                {!user ? (
                  <div className="mt-3">
                    <p className="text-sm text-slate-600 dark:text-zinc-400">
                      Sign in with Google to publish your verified review for {phone.name}.
                    </p>
                    <button
                      type="button"
                      onClick={onGoogleSignIn}
                      className="mt-4 h-10 px-4 rounded-lg bg-[#2563EB] text-white text-sm font-medium hover:bg-blue-700 cursor-pointer"
                    >
                      Continue with Google
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
                    <div>
                      <span className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1.5">
                        Rating
                      </span>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => setReviewRating(star)}
                            aria-label={`Rate ${star} stars`}
                            className="p-1 cursor-pointer"
                          >
                            <Star
                              className={`w-5 h-5 ${
                                star <= reviewRating
                                  ? 'text-amber-500 fill-current'
                                  : 'text-slate-300 dark:text-zinc-700'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="review-title"
                        className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1"
                      >
                        Headline
                      </label>
                      <input
                        id="review-title"
                        type="text"
                        value={reviewTitle}
                        onChange={(e) => setReviewTitle(e.target.value)}
                        placeholder="Summarize your experience"
                        className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                        required
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="review-comment"
                        className="block text-xs font-medium text-slate-600 dark:text-zinc-400 mb-1"
                      >
                        Review Details
                      </label>
                      <textarea
                        id="review-comment"
                        rows={3}
                        value={reviewComment}
                        onChange={(e) => setReviewComment(e.target.value)}
                        placeholder="How are battery life, camera quality, and display?"
                        className="w-full p-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100"
                        required
                      />
                    </div>

                    {reviewError && (
                      <p className="text-xs text-red-600 dark:text-red-400">{reviewError}</p>
                    )}

                    <button
                      type="submit"
                      disabled={reviewSubmitting}
                      className="w-full h-10 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-semibold hover:bg-[#2563EB] dark:hover:bg-[#2563EB] dark:hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      {reviewSubmitting ? 'Publishing...' : 'Publish Review'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
