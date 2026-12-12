import { useState } from 'react';
import { Smartphone } from 'lucide-react';

interface PhoneImageProps {
  src: string;
  alt: string;
  className?: string;
  accentHex?: string;
}

export function PhoneImage({ src, alt, className = '', accentHex = '#2563EB' }: PhoneImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 dark:from-zinc-800 dark:to-zinc-900 text-slate-500 dark:text-zinc-400 ${className}`}
        aria-label={alt}
      >
        <div
          className="w-12 h-12 rounded-xl flex items-center justify-center mb-2 border border-slate-300/60 dark:border-zinc-700"
          style={{ backgroundColor: `${accentHex}18` }}
        >
          <Smartphone className="w-6 h-6" style={{ color: accentHex }} />
        </div>
        <span className="text-xs font-medium px-4 text-center line-clamp-1">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
