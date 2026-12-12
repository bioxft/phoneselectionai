import { Trash2, X } from 'lucide-react';
import type { CurrencyCode, Phone } from '../types/phone';
import { formatPrice, getPhonePrice } from '../utils/recommender';
import { PhoneImage } from './PhoneImage';

interface CompareModalProps {
  open: boolean;
  onClose: () => void;
  phones: Phone[];
  currency: CurrencyCode;
  onRemovePhone: (phoneId: string) => void;
  onSelectPhone: (phone: Phone) => void;
  onAddToCart: (phone: Phone) => void;
}

export function CompareModal({
  open,
  onClose,
  phones,
  currency,
  onRemovePhone,
  onSelectPhone,
  onAddToCart,
}: CompareModalProps) {
  if (!open) return null;

  const specRows: Array<{ label: string; getValue: (p: Phone) => string }> = [
    { label: 'Starting Price', getValue: (p) => formatPrice(getPhonePrice(p, currency), currency) },
    { label: 'Display', getValue: (p) => p.specs.display },
    { label: 'Processor', getValue: (p) => p.specs.processor },
    { label: 'Rear Camera', getValue: (p) => p.specs.rearCamera },
    { label: 'Front Camera', getValue: (p) => p.specs.frontCamera },
    { label: 'Battery & Charging', getValue: (p) => `${p.specs.battery} · ${p.specs.charging}` },
    { label: 'OS & Updates', getValue: (p) => `${p.specs.os} (${p.specs.softwareYears})` },
    { label: 'AnTuTu Benchmark', getValue: (p) => p.specs.antutuScore.toLocaleString('en-US') },
    { label: 'Geekbench 6 Multi', getValue: (p) => p.specs.geekbenchMulti.toLocaleString('en-US') },
    { label: 'Weight & Build', getValue: (p) => `${p.specs.weightGrams}g · ${p.specs.build}` },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Side-by-Side Smartphone Comparison"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
    >
      <div className="w-full max-w-5xl max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-[#121216] p-6 sm:p-8">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-zinc-800">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-zinc-100">
              Side-by-Side Comparison
            </h2>
            <p className="text-xs text-slate-500 dark:text-zinc-400 mt-0.5">
              Comparing {phones.length} of up to 3 smartphones across hardware, benchmarks, and scores
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison dialog"
            className="w-10 h-10 rounded-lg border border-slate-200 dark:border-zinc-800 flex items-center justify-center text-slate-700 dark:text-zinc-300 hover:bg-slate-100 dark:hover:bg-zinc-900 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {phones.length === 0 ? (
          <div className="py-12 text-center text-sm text-slate-500 dark:text-zinc-400">
            Select up to 3 phones from recommendations or the catalog to compare their specs side by side.
          </div>
        ) : (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr>
                  <th className="w-44 pb-4 pr-4 align-top text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400">
                    Model
                  </th>
                  {phones.map((phone) => (
                    <th key={phone.id} className="pb-4 px-3 align-top min-w-[190px]">
                      <div className="aspect-[4/3] rounded-xl overflow-hidden bg-slate-100 dark:bg-zinc-900 mb-3">
                        <PhoneImage
                          src={phone.imageUrl}
                          alt={phone.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-medium text-slate-500 dark:text-zinc-400">
                            {phone.brand}
                          </div>
                          <div className="font-display text-base font-bold text-slate-900 dark:text-zinc-100">
                            {phone.name}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemovePhone(phone.id)}
                          aria-label={`Remove ${phone.name} from comparison`}
                          className="p-1.5 rounded-md text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onSelectPhone(phone);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-zinc-800 text-xs font-medium text-slate-700 dark:text-zinc-300 hover:bg-slate-50 dark:hover:bg-zinc-900 cursor-pointer"
                        >
                          Specs
                        </button>
                        <button
                          type="button"
                          onClick={() => onAddToCart(phone)}
                          className="px-3 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-medium hover:bg-blue-700 cursor-pointer"
                        >
                          Add to Bag
                        </button>
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800 text-sm">
                {specRows.map((row) => (
                  <tr key={row.label}>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-500 dark:text-zinc-400 align-top">
                      {row.label}
                    </td>
                    {phones.map((phone) => (
                      <td
                        key={phone.id}
                        className="py-3 px-3 text-xs sm:text-sm text-slate-800 dark:text-zinc-200 align-top tabular-nums"
                      >
                        {row.getValue(phone)}
                      </td>
                    ))}
                  </tr>
                ))}

                {/* Score Bars */}
                <tr>
                  <td className="py-3 pr-4 text-xs font-semibold text-slate-500 dark:text-zinc-400 align-top">
                    5-Axis Scores
                  </td>
                  {phones.map((phone) => (
                    <td key={phone.id} className="py-3 px-3 align-top">
                      <div className="space-y-1.5 text-xs tabular-nums">
                        {(['display', 'performance', 'camera', 'battery', 'value'] as const).map((k) => (
                          <div key={k} className="flex items-center justify-between gap-2">
                            <span className="capitalize text-slate-500 dark:text-zinc-400">{k}</span>
                            <span className="font-mono font-semibold text-slate-900 dark:text-zinc-100">
                              {phone.scores[k].toFixed(1)}/10
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                  ))}
                </tr>

                {/* Pros & Cons */}
                <tr>
                  <td className="py-3 pr-4 text-xs font-semibold text-slate-500 dark:text-zinc-400 align-top">
                    Pros &amp; Cons
                  </td>
                  {phones.map((phone) => (
                    <td key={phone.id} className="py-3 px-3 align-top text-xs space-y-2">
                      <ul className="space-y-1 text-slate-700 dark:text-zinc-300">
                        {phone.pros.slice(0, 2).map((pro) => (
                          <li key={pro}>+ {pro}</li>
                        ))}
                      </ul>
                      <ul className="space-y-1 text-slate-500 dark:text-zinc-400">
                        {phone.cons.slice(0, 2).map((con) => (
                          <li key={con}>− {con}</li>
                        ))}
                      </ul>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
