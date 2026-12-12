import { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  GitCompare,
  MessageSquare,
  Send,
  ShoppingBag,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import type {
  ChatMessage,
  CurrencyCode,
  Phone,
  PhoneScores,
  PriorityMode,
  RecommendationResponse,
} from '../types/phone';
import { formatPrice, getDisplayPhoneName, getPhonePrice } from '../utils/recommender';
import { PhoneImage } from './PhoneImage';

interface RecommendationResultsProps {
  isAnalyzing: boolean;
  error: string | null;
  onRetry: () => void;
  recommendation: RecommendationResponse | null;
  catalog: Phone[];
  currency: CurrencyCode;
  minBudget: number;
  maxBudget: number;
  priority: PriorityMode;
  compareIds: string[];
  onToggleCompare: (phoneId: string) => void;
  onOpenCompare: () => void;
  onSelectPhone: (phone: Phone) => void;
  onQuickAddToCart: (phone: Phone) => void;
}

const SCORE_LABELS: Array<{ key: keyof PhoneScores; label: string }> = [
  { key: 'display', label: 'Display' },
  { key: 'performance', label: 'Performance' },
  { key: 'camera', label: 'Camera' },
  { key: 'battery', label: 'Battery' },
  { key: 'value', label: 'Value' },
];

export function RecommendationResults({
  isAnalyzing,
  error,
  onRetry,
  recommendation,
  catalog,
  currency,
  minBudget,
  maxBudget,
  priority,
  compareIds,
  onToggleCompare,
  onOpenCompare,
  onSelectPhone,
  onQuickAddToCart,
}: RecommendationResultsProps) {
  const [chatOpen, setChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  if (!isAnalyzing && !error && !recommendation) {
    return null;
  }

  const findPhone = (id: string) => catalog.find((p) => p.id === id);

  const handleAskAi = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || chatLoading || !recommendation) return;

    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: trimmed,
    };
    const nextHistory = [...chatMessages, userMsg];
    setChatMessages(nextHistory);
    setChatInput('');
    setChatLoading(true);
    setChatError(null);

    try {
      const recIds = [
        recommendation.winner.phoneId,
        ...recommendation.runnersUp.map((r) => r.phoneId),
      ];
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: trimmed,
          currency,
          priority,
          minBudget,
          maxBudget,
          recommendedPhoneIds: recIds,
          history: nextHistory,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to get AI response.');
      }
      setChatMessages((prev) => [
        ...prev,
        { id: `a_${Date.now()}`, role: 'assistant', text: data.answer },
      ]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Unable to reach AI advisor.');
    } finally {
      setChatLoading(false);
    }
  };

  if (isAnalyzing) {
    return (
      <section
        id="results-section"
        className="scroll-mt-20 py-12 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/70 dark:bg-zinc-950/60"
      >
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="flex items-center gap-3 mb-6">
            <Sparkles className="w-5 h-5 text-[#2563EB] animate-pulse" />
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
              Benchmarking smartphones in your {formatPrice(minBudget, currency)} – {formatPrice(maxBudget, currency)} bracket...
            </h2>
          </div>
          <div className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6 sm:p-8 animate-pulse">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-4 aspect-[4/3] rounded-xl bg-slate-200 dark:bg-zinc-800" />
              <div className="lg:col-span-8 space-y-4">
                <div className="h-4 w-40 rounded bg-slate-200 dark:bg-zinc-800" />
                <div className="h-8 w-2/3 rounded bg-slate-200 dark:bg-zinc-800" />
                <div className="h-20 w-full rounded bg-slate-100 dark:bg-zinc-900" />
                <div className="grid grid-cols-5 gap-3 pt-2">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-8 rounded bg-slate-200 dark:bg-zinc-800" />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section id="results-section" className="scroll-mt-20 py-10 border-b border-slate-200 dark:border-zinc-800">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0 mt-0.5" />
              <div>
                <h2 className="text-sm font-semibold text-red-900 dark:text-red-200">
                  AI Recommendation Unavailable
                </h2>
                <p className="text-sm text-red-700 dark:text-red-300 mt-0.5">{error}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
            >
              Try Again
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (!recommendation) return null;

  const winnerPhone = findPhone(recommendation.winner.phoneId) || catalog[0];
  const winnerPrice = getPhonePrice(winnerPhone, currency);
  const winnerInCompare = compareIds.includes(winnerPhone.id);

  const suggestedQuestions = [
    `Is the ${winnerPhone.name} good for BGMI / Genshin Impact?`,
    `How is night photography on ${winnerPhone.name} vs rivals?`,
    `Will ${winnerPhone.name} stay fast after 3 years?`,
  ];

  return (
    <section
      id="results-section"
      className="scroll-mt-20 py-12 border-b border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-950/50"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        {/* Section Header */}
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#2563EB] dark:text-blue-400">
              AI Recommendation Results · {recommendation.budgetBracketLabel}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-100 mt-1">
              #1 Overall Winner &amp; Top Contenders
            </h2>
            <p className="text-sm text-slate-600 dark:text-zinc-400 mt-1 max-w-2xl">
              {recommendation.analysisSummary}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {compareIds.length >= 2 && (
              <button
                type="button"
                onClick={onOpenCompare}
                className="h-10 px-4 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-sm font-medium inline-flex items-center gap-2 hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
              >
                <GitCompare className="w-4 h-4" />
                <span>Compare Selected ({compareIds.length}/3)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setChatOpen((prev) => !prev)}
              className="h-10 px-4 rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-slate-900 dark:text-zinc-100 text-sm font-medium inline-flex items-center gap-2 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-[#2563EB]" />
              <span>{chatOpen ? 'Hide Ask AI' : 'Ask AI Follow-Up'}</span>
            </button>
          </div>
        </div>

        {/* #1 AI Best Pick Spotlight Card */}
        <motion.article
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6 sm:p-8"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Image + Quick Actions */}
            <div className="lg:col-span-4 flex flex-col">
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-zinc-900 border border-slate-200/70 dark:border-zinc-800">
                <PhoneImage
                  src={winnerPhone.imageUrl}
                  alt={getDisplayPhoneName(winnerPhone.brand, winnerPhone.name)}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="mt-4 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-500 dark:text-zinc-400">Starting at</span>
                  <div className="font-mono text-2xl font-bold text-slate-900 dark:text-zinc-100 tabular-nums">
                    {formatPrice(winnerPrice, currency)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleCompare(winnerPhone.id)}
                  className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                    winnerInCompare
                      ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400'
                      : 'border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                  }`}
                >
                  {winnerInCompare ? <Check className="w-3.5 h-3.5" /> : <GitCompare className="w-3.5 h-3.5" />}
                  <span>{winnerInCompare ? 'In Compare' : 'Compare'}</span>
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onSelectPhone(winnerPhone)}
                  className="h-10 px-4 rounded-lg border border-slate-200 dark:border-zinc-800 text-sm font-medium text-slate-800 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors whitespace-nowrap cursor-pointer"
                >
                  Full Specs
                </button>
                <button
                  type="button"
                  onClick={() => onQuickAddToCart(winnerPhone)}
                  className="h-10 px-4 rounded-lg bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Add to Bag</span>
                </button>
              </div>
            </div>

            {/* Right Verdict, Category Reasons & Score Breakdown */}
            <div className="lg:col-span-8">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-zinc-400">
                <span className="text-[#2563EB] dark:text-blue-400 font-semibold">AI Best Pick · #1 Winner</span>
                <span aria-hidden="true">·</span>
                <span>{winnerPhone.brand}</span>
                <span aria-hidden="true">·</span>
                <span>{winnerPhone.specs.processor}</span>
              </div>

              <h3 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-zinc-100 mt-1.5">
                {winnerPhone.name}
              </h3>
              <p className="text-base font-medium text-slate-700 dark:text-zinc-300 mt-1">
                {recommendation.winner.verdictHeadline}
              </p>

              {/* AI Verdict Box (clean hairline border, zero border-l-4) */}
              <div className="mt-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900/70 p-4 sm:p-5">
                <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mb-1.5">
                  AI Verdict
                </div>
                <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed">
                  {recommendation.winner.verdictExplanation}
                </p>

                <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">Display: </span>
                    <span className="text-slate-600 dark:text-zinc-400">{recommendation.winner.categoryReasons.display}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">Processor: </span>
                    <span className="text-slate-600 dark:text-zinc-400">{recommendation.winner.categoryReasons.performance}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">Camera: </span>
                    <span className="text-slate-600 dark:text-zinc-400">{recommendation.winner.categoryReasons.camera}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">Battery: </span>
                    <span className="text-slate-600 dark:text-zinc-400">{recommendation.winner.categoryReasons.battery}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-semibold text-slate-900 dark:text-zinc-100">Software Longevity: </span>
                    <span className="text-slate-600 dark:text-zinc-400">{recommendation.winner.categoryReasons.software}</span>
                  </div>
                </div>
              </div>

              {/* 5-Axis Score Breakdown */}
              <div className="mt-5 grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                {SCORE_LABELS.map(({ key, label }) => {
                  const score = Number(recommendation.winner.scores[key] ?? winnerPhone.scores[key]);
                  const pct = Math.min(100, Math.max(0, score * 10));
                  return (
                    <div key={key} className="rounded-xl border border-slate-200/80 dark:border-zinc-800 p-2.5">
                      <div className="flex items-center justify-between gap-2 text-[11px] xl:text-xs mb-1.5">
                        <span className="font-medium text-slate-600 dark:text-zinc-400 truncate">{label}</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100 tabular-nums shrink-0">
                          {score.toFixed(1)}
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#2563EB]"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pros & Cons */}
              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <div className="font-semibold text-slate-900 dark:text-zinc-100 mb-1.5">Key Strengths</div>
                  <ul className="space-y-1 text-slate-600 dark:text-zinc-400">
                    {recommendation.winner.pros.slice(0, 3).map((pro) => (
                      <li key={pro}>+ {pro}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <div className="font-semibold text-slate-900 dark:text-zinc-100 mb-1.5">Trade-Offs</div>
                  <ul className="space-y-1 text-slate-600 dark:text-zinc-400">
                    {recommendation.winner.cons.slice(0, 2).map((con) => (
                      <li key={con}>− {con}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </motion.article>

        {/* Strong Runners-Up Grid */}
        <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
          {recommendation.runnersUp.map((runner, index) => {
            const phone = findPhone(runner.phoneId);
            if (!phone) return null;
            const price = getPhonePrice(phone, currency);
            const isCompared = compareIds.includes(phone.id);

            return (
              <article
                key={phone.id}
                className="rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-5 flex flex-col justify-between transition-transform duration-200 hover:-translate-y-0.5"
              >
                <div>
                  <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-zinc-900 mb-4">
                    <PhoneImage
                      src={phone.imageUrl}
                      alt={getDisplayPhoneName(phone.brand, phone.name)}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-zinc-400">
                    <span>Runner-Up #{index + 2} · {phone.brand}</span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100 tabular-nums">
                      {formatPrice(price, currency)}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100 mt-1">
                    {phone.name}
                  </h3>
                  <p className="text-xs font-medium text-[#2563EB] dark:text-blue-400 mt-0.5">
                    {runner.tagline}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-zinc-400 mt-2 leading-relaxed">
                    {runner.whyRunnerUp}
                  </p>
                </div>

                <div className="mt-4 pt-4 border-t border-slate-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onToggleCompare(phone.id)}
                    className={`h-9 px-3 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                      isCompared
                        ? 'border-[#2563EB] bg-blue-50 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400'
                        : 'border-slate-200 dark:border-zinc-800 text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900'
                    }`}
                  >
                    {isCompared ? <Check className="w-3.5 h-3.5" /> : <GitCompare className="w-3.5 h-3.5" />}
                    <span>{isCompared ? 'Selected' : 'Compare'}</span>
                  </button>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPhone(phone)}
                      className="h-9 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-800 dark:text-zinc-200 hover:bg-slate-50 dark:hover:bg-zinc-900 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => onQuickAddToCart(phone)}
                      className="h-9 px-3 rounded-lg bg-slate-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-medium hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* Embedded Ask AI Follow-Up Assistant */}
        {chatOpen && (
          <div className="mt-8 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-zinc-800">
              <div>
                <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-zinc-100">
                  Ask PhoneMatch AI Advisor
                </h3>
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Ask follow-up questions about gaming frame rates, night photography, or competitor comparisons.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {suggestedQuestions.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => handleAskAi(q)}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-xs text-slate-700 dark:text-zinc-300 hover:border-[#2563EB] transition-colors cursor-pointer text-left"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>

            {chatMessages.length > 0 && (
              <div className="my-4 space-y-3 max-h-72 overflow-y-auto pr-1">
                {chatMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`rounded-xl p-3.5 text-sm leading-relaxed ${
                      msg.role === 'user'
                        ? 'bg-[#2563EB] text-white ml-auto max-w-xl'
                        : 'bg-slate-100 dark:bg-zinc-900 text-slate-800 dark:text-zinc-200 mr-auto max-w-2xl border border-slate-200 dark:border-zinc-800'
                    }`}
                  >
                    {msg.text}
                  </div>
                ))}
                {chatLoading && (
                  <div className="rounded-xl p-3.5 text-sm bg-slate-100 dark:bg-zinc-900 text-slate-500 dark:text-zinc-400 max-w-xs">
                    Analyzing specs and benchmarks...
                  </div>
                )}
              </div>
            )}

            {chatError && (
              <div className="my-3 text-xs text-red-600 dark:text-red-400">{chatError}</div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAskAi(chatInput);
              }}
              className="mt-4 flex items-center gap-2"
            >
              <label htmlFor="ask-ai-input" className="sr-only">
                Ask a follow-up question about recommended phones
              </label>
              <input
                id="ask-ai-input"
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask e.g. 'Is this good for BGMI/Genshin Impact?'"
                className="flex-1 h-11 px-4 rounded-xl border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm text-slate-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="h-11 px-5 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 disabled:opacity-50 whitespace-nowrap cursor-pointer"
              >
                <span>Ask</span>
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}

        {/* Compare Prompt Bar when 1 phone selected */}
        {compareIds.length === 1 && (
          <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] px-4 py-3 text-xs text-slate-600 dark:text-zinc-400">
            <span>Select 1 or 2 more phones to open the Side-by-Side Spec Comparison Table.</span>
            <span className="inline-flex items-center gap-1 text-[#2563EB] font-medium">
              1/3 Selected <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
