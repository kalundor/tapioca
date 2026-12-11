import React, { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { formatBRL } from '../utils/financeMath';

/**
 * Curva única do DESIGN.md do Tapioca Pay:
 * cubic-bezier(0.22, 0.8, 0.24, 1), entrada 280ms, troca de tela 320ms, contagem 600ms.
 */
export const EDITORIAL_EASE = [0.22, 0.8, 0.24, 1] as const;
export const EDITORIAL_EXIT_EASE = [0.22, 0.8, 0.24, 1] as const;
export const EDITORIAL_SPRING = {
  duration: 0.28,
  ease: [0.22, 0.8, 0.24, 1] as const,
};

interface NumberTickerProps {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
  centsClassName?: string;
  splitCents?: boolean;
  durationMs?: number;
}

/**
 * Smooth tabular number ticker (600ms, never resets to 0 when updating).
 */
export function NumberTicker({
  value,
  prefix = '',
  suffix = '',
  className = '',
  centsClassName = '',
  splitCents = false,
  durationMs = 600,
}: NumberTickerProps) {
  const [displayValue, setDisplayValue] = useState<number>(value);
  const prevValueRef = useRef<number>(value);

  useEffect(() => {
    const startVal = prevValueRef.current;
    const endVal = value;
    if (Math.abs(endVal - startVal) < 0.01) {
      setDisplayValue(endVal);
      prevValueRef.current = endVal;
      return;
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplayValue(endVal);
      prevValueRef.current = endVal;
      return;
    }

    let frameId = 0;
    const startTime = performance.now();
    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(1, elapsed / durationMs);
      // Smooth cubic deceleration matching cubic-bezier(0.22, 0.8, 0.24, 1)
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayValue(startVal + (endVal - startVal) * eased);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setDisplayValue(endVal);
        prevValueRef.current = endVal;
      }
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, durationMs]);

  const formatted = formatBRL(displayValue);

  if (!splitCents || !centsClassName) {
    return (
      <span className={`font-display-num tabular-nums ${className}`}>
        {prefix && <span className="text-[0.45em] font-bold mr-1 opacity-85 align-baseline">{prefix.trim()}</span>}
        {formatted}
        {suffix}
      </span>
    );
  }

  const commaIdx = formatted.lastIndexOf(',');
  const integerPart = commaIdx >= 0 ? formatted.slice(0, commaIdx) : formatted;
  const decimalPart = commaIdx >= 0 ? formatted.slice(commaIdx) : '';

  return (
    <span className={`font-display-num tabular-nums ${className}`}>
      {prefix}
      <span>{integerPart}</span>
      {decimalPart && <span className={centsClassName}>{decimalPart}</span>}
      {suffix}
    </span>
  );
}

interface SpotlightBentoProps extends React.HTMLAttributes<HTMLElement> {
  children: React.ReactNode;
  className?: string;
  as?: 'section' | 'div';
  delay?: number;
  hoverLift?: boolean;
}

/**
 * Paper-warm architectural card with 1px hairline border (--line) and single 280ms entrance.
 */
export function SpotlightBento({
  children,
  className = '',
  as = 'section',
  delay = 0,
  hoverLift = false,
  ...rest
}: SpotlightBentoProps) {
  const MotionTag = as === 'div' ? motion.div : motion.section;
  const cappedDelay = Math.min(delay, 0.15);

  return (
    <MotionTag
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={
        hoverLift
          ? {
              y: -2,
              transition: { duration: 0.18, ease: EDITORIAL_EASE },
            }
          : undefined
      }
      whileTap={hoverLift ? { scale: 0.992 } : undefined}
      transition={{
        duration: 0.26,
        delay: cappedDelay,
        ease: EDITORIAL_EASE,
      }}
      className={`glass-card rounded-[26px] overflow-hidden ${
        hoverLift ? 'xbox-tile' : ''
      } ${className}`}
      {...(rest as any)}
    >
      <div className="relative z-10 h-full">{children}</div>
    </MotionTag>
  );
}

interface BentoMotionTileProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}

export function BentoMotionTile({
  children,
  delay = 0,
  className = '',
  ...props
}: BentoMotionTileProps) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      whileHover={{ y: -2, transition: { duration: 0.18, ease: EDITORIAL_EASE } }}
      whileTap={{ scale: 0.97 }}
      transition={{ duration: 0.26, delay: Math.min(delay, 0.15), ease: EDITORIAL_EASE }}
      className={`glass-card xbox-tile ${className}`}
      {...(props as any)}
    >
      {children}
    </motion.button>
  );
}

interface EditorialModalShellProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  ariaLabel?: string;
  ariaLabelledBy?: string;
  variant?: 'dialog' | 'palette' | 'sheet';
  containerClassName?: string;
  zIndexClass?: string;
}

export function EditorialModalShell({
  isOpen,
  onClose,
  children,
  ariaLabel,
  ariaLabelledBy,
  variant = 'dialog',
  containerClassName = '',
  zIndexClass = 'z-50',
}: EditorialModalShellProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const panelVariants =
    variant === 'sheet'
      ? {
          initial: { opacity: 0, y: '100%' },
          animate: {
            opacity: 1,
            y: 0,
            transition: { duration: 0.28, ease: EDITORIAL_EASE },
          },
          exit: {
            opacity: 0,
            y: '100%',
            transition: { duration: 0.2, ease: EDITORIAL_EXIT_EASE },
          },
        }
      : variant === 'palette'
        ? {
            initial: { opacity: 0, y: -10, scale: 0.985 },
            animate: {
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: 0.24, ease: EDITORIAL_EASE },
            },
            exit: {
              opacity: 0,
              y: -6,
              scale: 0.985,
              transition: { duration: 0.15, ease: EDITORIAL_EXIT_EASE },
            },
          }
        : {
            initial: { opacity: 0, y: 12, scale: 0.985 },
            animate: {
              opacity: 1,
              y: 0,
              scale: 1,
              transition: { duration: 0.28, ease: EDITORIAL_EASE },
            },
            exit: {
              opacity: 0,
              y: 8,
              scale: 0.985,
              transition: { duration: 0.18, ease: EDITORIAL_EXIT_EASE },
            },
          };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          aria-labelledby={ariaLabelledBy}
          className={`fixed inset-0 overflow-y-auto ${zIndexClass} ${containerClassName}`}
        >
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.2, ease: EDITORIAL_EASE } }}
            exit={{ opacity: 0, transition: { duration: 0.16, ease: EDITORIAL_EXIT_EASE } }}
            onClick={onClose}
            className="fixed inset-0 bg-[#08331B]/75 backdrop-blur-sm"
          />
          <motion.div
            initial={panelVariants.initial}
            animate={panelVariants.animate}
            exit={panelVariants.exit}
            className="relative z-10 w-full flex justify-center pointer-events-none my-auto sm:my-0"
          >
            <div className="pointer-events-auto w-full flex justify-center">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export interface SegmentedOption<T extends string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
}

interface AnimatedSegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (next: T) => void;
  layoutId: string;
  ariaLabel: string;
  variant?: 'surface' | 'hero';
  className?: string;
}

export function AnimatedSegmentedControl<T extends string>({
  options,
  value,
  onChange,
  layoutId,
  ariaLabel,
  variant = 'surface',
  className = '',
}: AnimatedSegmentedControlProps<T>) {
  const isHero = variant === 'hero';
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`p-1 rounded-2xl inline-flex max-w-full flex-wrap sm:flex-nowrap items-center gap-1 bg-[#F2EAD7]/85 dark:bg-[#08331B]/90 ${className}`}
    >
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <motion.button
            key={opt.id}
            type="button"
            aria-pressed={active}
            whileTap={{ scale: 0.96 }}
            onClick={() => onChange(opt.id)}
            className={`relative min-h-[44px] sm:min-h-[36px] px-3 sm:px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap shrink-0 flex items-center justify-center gap-1.5 cursor-pointer ${
              active
                ? isHero
                  ? 'text-[#0E2A12]'
                  : 'text-[#0E2A12]'
                : 'text-[#4D6250] dark:text-[#B5CEBC] hover:text-[#0E2A12] dark:hover:text-[#FBF6EA]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                className="absolute inset-0 rounded-xl bg-[#79C70D] shadow-[0_6px_14px_-6px_rgba(121,199,13,0.65)]"
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {opt.icon}
              <span>{opt.label}</span>
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}

interface SlideViewTransitionProps {
  viewKey: string;
  children: React.ReactNode;
}

export function SlideViewTransition({ viewKey, children }: SlideViewTransitionProps) {
  return (
    <div className="relative">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={viewKey}
          initial={{ opacity: 0, y: 10, scale: 0.994 }}
          animate={{
            opacity: 1,
            y: 0,
            scale: 1,
            transition: { type: 'spring', stiffness: 360, damping: 32, mass: 0.85 },
          }}
          exit={{
            opacity: 0,
            y: -6,
            scale: 0.996,
            transition: { duration: 0.14, ease: EDITORIAL_EXIT_EASE },
          }}
          className="w-full"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

interface ShimmerActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  children: React.ReactNode;
  variant?: 'lime' | 'forest' | 'cobalt';
}

/**
 * Capsule primary/dark button matching DESIGN.md §7 (no gradients, no colored shadows).
 */
export function ShimmerActionButton({
  children,
  variant = 'forest',
  className = '',
  ...props
}: ShimmerActionButtonProps) {
  const isLime = variant === 'lime' || variant === 'cobalt';
  return (
    <motion.button
      whileHover={props.disabled ? undefined : { y: -1 }}
      whileTap={props.disabled ? undefined : { scale: 0.965 }}
      transition={{ duration: 0.15, ease: EDITORIAL_EASE }}
      className={`rounded-xl font-bold cursor-pointer xbox-tile disabled:opacity-60 disabled:cursor-not-allowed ${
        isLime
          ? 'bg-[#79C70D] hover:bg-[#6FB70B] text-[#0E2A12]'
          : 'bg-[#0E4D2A] hover:bg-[#0B3D21] dark:bg-[#79C70D] dark:hover:bg-[#6FB70B] text-[#FBF6EA] dark:text-[#0E2A12]'
      } ${className}`}
      {...(props as any)}
    >
      <span className="relative z-10 flex items-center justify-center gap-2">{children}</span>
    </motion.button>
  );
}
