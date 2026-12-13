interface BrandLogoProps {
  compact?: boolean;
  darkText?: boolean;
}

export function BrandLogo({ compact = false, darkText = false }: BrandLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 via-violet-600 to-indigo-700 shadow-md ring-1 ring-white/20">
        <svg
          viewBox="0 0 28 28"
          className="h-5 w-5"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 14h4l2.5-6 3.8 12 3-7.5L19.5 14H24"
            stroke="#FBBF24"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!compact && (
        <span
          className={`font-display text-lg font-bold tracking-tight ${
            darkText ? 'text-navy-900' : 'text-white'
          }`}
        >
          Pulse<span className="text-amber-400">Pass</span>
        </span>
      )}
    </div>
  );
}
