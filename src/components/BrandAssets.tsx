import React from 'react';

export function SectionEyebrow({
  code,
  label,
  light = false,
}: {
  code: string;
  label: string;
  light?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2 font-eyebrow">
      <span className={light ? 'text-[#0E2A12]' : 'text-[#0E4D2A] dark:text-[#79C70D]'}>
        {code}
      </span>
      <span
        aria-hidden="true"
        className={light ? 'text-[#0E2A12]/40' : 'text-[#4D6250]/40 dark:text-[#B5CEBC]/40'}
      >
        /
      </span>
      <span
        className={
          light
            ? 'text-[#FBF6EA]/80'
            : 'text-[#4D6250] dark:text-[#B5CEBC]'
        }
      >
        {label}
      </span>
    </div>
  );
}

export function BankEmblem({
  institution,
  size = 'md',
}: {
  institution: string;
  size?: 'sm' | 'md';
}) {
  const lower = institution.toLowerCase();
  const dim = size === 'sm' ? 'w-7 h-7 text-[10px]' : 'w-8 h-8 text-xs';

  if (lower.includes('nu')) {
    return (
      <span
        aria-hidden="true"
        className={`${dim} rounded-[6px] bg-[#0E4D2A] text-[#FBF6EA] font-bold flex items-center justify-center shrink-0`}
      >
        Nu
      </span>
    );
  }
  if (lower.includes('inter')) {
    return (
      <span
        aria-hidden="true"
        className={`${dim} rounded-[6px] bg-[#F5A623] text-[#0E2A12] font-bold flex items-center justify-center shrink-0`}
      >
        in
      </span>
    );
  }
  if (lower.includes('santander')) {
    return (
      <span
        aria-hidden="true"
        className={`${dim} rounded-[6px] bg-[#D92D20] text-[#FBF6EA] font-bold flex items-center justify-center shrink-0`}
      >
        S
      </span>
    );
  }
  if (lower.includes('itaú') || lower.includes('itau')) {
    return (
      <span
        aria-hidden="true"
        className={`${dim} rounded-[6px] bg-[#08331B] text-[#FFB81C] font-bold flex items-center justify-center shrink-0`}
      >
        i
      </span>
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${dim} rounded-[6px] bg-[#0E4D2A] dark:bg-[#12301F] text-[#FBF6EA] font-bold flex items-center justify-center shrink-0`}
    >
      TP
    </span>
  );
}

/**
 * Geometric metallic EMV chip SVG for connected Pluggy bank/credit cards.
 */
export function CardChipSvg({ className = 'w-6 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 36 28" fill="none" className={className} aria-hidden="true">
      <rect
        x="1"
        y="1"
        width="34"
        height="26"
        rx="4"
        fill="rgba(251,246,234,0.12)"
        stroke="rgba(251,246,234,0.34)"
        strokeWidth="1.2"
      />
      <path
        d="M1 10H13M23 10H35M1 18H13M23 18H35M13 1V27M23 1V27"
        stroke="rgba(251,246,234,0.28)"
        strokeWidth="1"
      />
    </svg>
  );
}

/**
 * Crisp SVG Radial Gauge Ring for savings ratio, housing 30% benchmark, and goal progress.
 */
export function CircularGaugeSvg({
  valuePct,
  size = 54,
  strokeWidth = 4,
  trackColor = 'rgba(20,35,27,0.12)',
  fillColor = '#0E4D2A',
  label,
  sublabel,
  labelClassName = 'text-[#14231B] dark:text-[#FBF6EA]',
}: {
  valuePct: number;
  size?: number;
  strokeWidth?: number;
  trackColor?: string;
  fillColor?: string;
  label?: string;
  sublabel?: string;
  labelClassName?: string;
}) {
  const clamped = Math.max(0, Math.min(100, valuePct));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const dashOffset = c - (clamped / 100) * c;

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={fillColor}
          strokeWidth={strokeWidth}
          strokeLinecap="butt"
          strokeDasharray={c}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      {(label || sublabel) && (
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
          {label && (
            <span className={`font-display-num text-xs font-bold tabular-nums ${labelClassName}`}>
              {label}
            </span>
          )}
          {sublabel && (
            <span className="text-[8px] uppercase tracking-wider opacity-65 mt-0.5">{sublabel}</span>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Official Mascote Sorridente for empty states & disconnected notices (DESIGN.md §8).
 */
export function EmptyStateVaultIllustration({
  className = 'w-20 h-20',
  jumping = false,
}: {
  className?: string;
  jumping?: boolean;
}) {
  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 ${className}`}
    >
      <img
        src={
          jumping
            ? '/assets/aistudio/Mascote_Tapioca_Fofinho_Saltitante_0e9d3113.png'
            : '/assets/aistudio/Mascote_Tapioca_Sorridente_e049c6ad.png'
        }
        alt="Mascote Tapioca Pay"
        className="w-full h-full object-contain drop-shadow-sm"
      />
    </div>
  );
}
