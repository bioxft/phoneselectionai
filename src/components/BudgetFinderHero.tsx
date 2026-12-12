import { ArrowRight, BatteryCharging, Camera, Cpu, Layers, SlidersHorizontal, Smartphone } from 'lucide-react';
import { IMG_HERO_SHOWCASE } from '../data/phones';
import { BUDGET_LIMITS, formatPrice } from '../utils/recommender';
import type { CurrencyCode, PriorityMode } from '../types/phone';
import { PhoneImage } from './PhoneImage';

interface BudgetFinderHeroProps {
  currency: CurrencyCode;
  onChangeCurrency: (c: CurrencyCode) => void;
  minBudget: number;
  maxBudget: number;
  onChangeMinBudget: (val: number) => void;
  onChangeMaxBudget: (val: number) => void;
  priority: PriorityMode;
  onChangePriority: (p: PriorityMode) => void;
  onFindBestPhone: () => void;
  isAnalyzing: boolean;
}

const PRIORITY_OPTIONS: Array<{
  id: PriorityMode;
  label: string;
  subtitle: string;
  Icon: typeof Layers;
}> = [
  { id: 'all-rounder', label: 'All-Rounder', subtitle: 'Balanced everywhere', Icon: Layers },
  { id: 'pro-camera', label: 'Pro Camera', subtitle: 'Optics & night shots', Icon: Camera },
  { id: 'heavy-gaming', label: 'Heavy Gaming', subtitle: 'Peak FPS & thermals', Icon: Cpu },
  { id: 'battery-beast', label: 'Battery Beast', subtitle: '2-day endurance', Icon: BatteryCharging },
  { id: 'compact-clean', label: 'Compact', subtitle: 'Ergonomic & bloat-free', Icon: Smartphone },
];

export function BudgetFinderHero({
  currency,
  onChangeCurrency,
  minBudget,
  maxBudget,
  onChangeMinBudget,
  onChangeMaxBudget,
  priority,
  onChangePriority,
  onFindBestPhone,
  isAnalyzing,
}: BudgetFinderHeroProps) {
  const limits = BUDGET_LIMITS[currency];
  const minPercent = ((minBudget - limits.min) / (limits.max - limits.min)) * 100;
  const maxPercent = ((maxBudget - limits.min) / (limits.max - limits.min)) * 100;

  const handleMinSlider = (raw: number) => {
    const clamped = Math.min(raw, maxBudget - limits.step);
    onChangeMinBudget(Math.max(limits.min, clamped));
  };

  const handleMaxSlider = (raw: number) => {
    const clamped = Math.max(raw, minBudget + limits.step);
    onChangeMaxBudget(Math.min(limits.max, clamped));
  };

  const handleMinInput = (rawStr: string) => {
    const num = Number(rawStr);
    if (!Number.isFinite(num)) return;
    onChangeMinBudget(Math.max(0, Math.min(num, maxBudget)));
  };

  const handleMaxInput = (rawStr: string) => {
    const num = Number(rawStr);
    if (!Number.isFinite(num)) return;
    onChangeMaxBudget(Math.max(minBudget, Math.min(num, limits.max * 2)));
  };

  return (
    <section id="finder-section" className="scroll-mt-20 pt-8 pb-12 sm:pt-12 sm:pb-16 border-b border-slate-200 dark:border-zinc-800">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          {/* Left Column: Editorial Headline + AI Budget Finder Controls */}
          <div className="lg:col-span-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <p className="text-xs font-medium tracking-wider uppercase text-slate-500 dark:text-zinc-400">
                  Intelligent Hardware Matcher · 18 Flagship &amp; Value Models
                </p>

                {/* Currency Switcher inside Finder Toolbar */}
                <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => onChangeCurrency('INR')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      currency === 'INR'
                        ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    INR ₹
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeCurrency('USD')}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      currency === 'USD'
                        ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-zinc-100 shadow-xs'
                        : 'text-slate-600 dark:text-zinc-400 hover:text-slate-900 dark:hover:text-zinc-200'
                    }`}
                  >
                    USD $
                  </button>
                </div>
              </div>

              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-slate-900 dark:text-zinc-100 leading-[1.08] [text-wrap:balance]">
                Find the absolute best smartphone for your exact budget.
              </h1>
              <p className="mt-4 text-base text-slate-600 dark:text-zinc-400 max-w-2xl leading-relaxed">
                Dial in your price ceiling and what matters most. Our AI hardware analyst benchmarks displays, silicon, optics, battery longevity, and update commitments to crown one clear winner.
              </p>
            </div>

            {/* Interactive Budget & Priority Workbench */}
            <div className="mt-8 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <SlidersHorizontal className="w-4 h-4 text-[#2563EB]" />
                  <span>Target Budget Range</span>
                </div>
                <div className="font-mono text-sm font-semibold text-[#2563EB] dark:text-blue-400 tabular-nums">
                  {formatPrice(minBudget, currency)} – {formatPrice(maxBudget, currency)}
                </div>
              </div>

              {/* Dual-Handle Range Slider */}
              <div className="relative h-8 flex items-center select-none">
                <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-zinc-800 relative overflow-hidden">
                  <div
                    className="absolute top-0 bottom-0 bg-[#2563EB]"
                    style={{
                      left: `${Math.max(0, Math.min(100, minPercent))}%`,
                      right: `${Math.max(0, Math.min(100, 100 - maxPercent))}%`,
                    }}
                  />
                </div>
                <input
                  type="range"
                  aria-label="Minimum budget slider"
                  min={limits.min}
                  max={limits.max}
                  step={limits.step}
                  value={Math.min(limits.max, Math.max(limits.min, minBudget))}
                  onChange={(e) => handleMinSlider(Number(e.target.value))}
                  className="budget-slider absolute inset-0 w-full z-20"
                />
                <input
                  type="range"
                  aria-label="Maximum budget slider"
                  min={limits.min}
                  max={limits.max}
                  step={limits.step}
                  value={Math.min(limits.max, Math.max(limits.min, maxBudget))}
                  onChange={(e) => handleMaxSlider(Number(e.target.value))}
                  className="budget-slider absolute inset-0 w-full z-30"
                />
              </div>

              {/* Direct Min & Max Numeric Inputs */}
              <div className="grid grid-cols-2 gap-4 mt-3">
                <div>
                  <label
                    htmlFor="min-budget-input"
                    className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1"
                  >
                    Minimum ({currency})
                  </label>
                  <input
                    id="min-budget-input"
                    type="number"
                    min={0}
                    step={limits.step}
                    value={minBudget}
                    onChange={(e) => handleMinInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm font-mono text-slate-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="max-budget-input"
                    className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-1"
                  >
                    Maximum ({currency})
                  </label>
                  <input
                    id="max-budget-input"
                    type="number"
                    min={0}
                    step={limits.step}
                    value={maxBudget}
                    onChange={(e) => handleMaxInput(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-200 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-900 text-sm font-mono text-slate-900 dark:text-zinc-100 tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  />
                </div>
              </div>

              {/* Priority Quick-Selects */}
              <div className="mt-5">
                <span className="block text-xs font-medium text-slate-500 dark:text-zinc-400 mb-2.5">
                  Primary Priority (Optional)
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {PRIORITY_OPTIONS.map(({ id, label, Icon }) => {
                    const active = priority === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => onChangePriority(id)}
                        className={`px-2.5 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'border-[#2563EB] bg-blue-50/70 dark:bg-blue-950/40 text-[#2563EB] dark:text-blue-400'
                            : 'border-slate-200 dark:border-zinc-800 bg-slate-50/60 dark:bg-zinc-900/60 text-slate-700 dark:text-zinc-300 hover:border-slate-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <Icon className="w-4 h-4 mb-1.5" />
                        <div className="text-xs font-semibold leading-tight whitespace-nowrap">
                          {label}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Primary CTA */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-slate-500 dark:text-zinc-400">
                  Evaluates display, silicon, camera, battery &amp; OS support
                </p>
                <button
                  type="button"
                  onClick={onFindBestPhone}
                  disabled={isAnalyzing}
                  className="w-full sm:w-auto h-11 px-6 rounded-xl bg-[#2563EB] hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{isAnalyzing ? 'Analyzing Hardware...' : 'Find My Best Phone'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Studio Hardware Showcase Visual */}
          <div className="lg:col-span-5 flex flex-col">
            <div className="relative rounded-2xl overflow-hidden border border-slate-200 dark:border-zinc-800 bg-slate-100 dark:bg-zinc-900 min-h-[280px] lg:h-full">
              <PhoneImage
                src={IMG_HERO_SHOWCASE}
                alt="Flagship Titanium and Obsidian Smartphones on architectural travertine"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
              <div className="absolute bottom-0 left-0 right-0 p-6 text-white">
                <p className="text-xs font-medium text-zinc-300 tracking-wide">
                  2025–2026 Verified Hardware Index
                </p>
                <p className="mt-1 font-display text-xl font-semibold leading-snug">
                  Unbiased specs, AnTuTu &amp; camera rankings, paired with direct doorstep delivery.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
