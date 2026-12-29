import type { ReactNode } from 'react';
import { AlertTriangle, ArrowUpRight } from 'lucide-react';
import { Link } from 'react-router-dom';

export { useFeedback } from '../../lib/useFeedback';

interface PanelProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
  headerAction?: ReactNode;
}

/** Glass panel with an icon heading, used for generator settings and info blocks. */
export function Panel({ title, subtitle, icon, children, className = '', headerAction }: PanelProps) {
  return (
    <section className={`glass relative overflow-hidden rounded-[1.6rem] p-5 sm:p-6 ${className}`}>
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
        aria-hidden="true"
      />
      <header className="mb-5 flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          {icon && (
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-gradient-to-br from-white/10 to-white/[0.02] text-amber-200">
              {icon}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="font-display text-[0.98rem] font-extrabold leading-snug text-white">{title}</h2>
            {subtitle && <p className="mt-1 text-xs leading-relaxed text-[#9299a8]">{subtitle}</p>}
          </div>
        </div>
        {headerAction && <div className="shrink-0">{headerAction}</div>}
      </header>
      {children}
    </section>
  );
}

interface FieldLabelProps {
  children: ReactNode;
  value?: ReactNode;
  className?: string;
}

/** Small uppercase field label with an optional value on the right. */
export function FieldLabel({ children, value, className = '' }: FieldLabelProps) {
  return (
    <div className={`mb-2 flex items-center justify-between gap-3 ${className}`}>
      <span className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#8f98ab]">{children}</span>
      {value !== undefined && <span className="text-xs font-extrabold text-amber-200/90">{value}</span>}
    </div>
  );
}

export interface ChipOption<T extends string | number> {
  value: T;
  label: string;
}

interface ChipGroupProps<T extends string | number> {
  options: ChipOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  className?: string;
}

/** Accessible single-select chip group. */
export function ChipGroup<T extends string | number>({ options, value, onChange, ariaLabel, className = '' }: ChipGroupProps<T>) {
  return (
    <div role="group" aria-label={ariaLabel} className={`flex flex-wrap gap-1.5 ${className}`}>
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={String(option.value)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`chip !min-h-[2.15rem] !px-3 !text-[0.76rem] ${active ? 'chip-active' : ''}`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

interface PoolSummaryProps {
  poolLabel: string;
  excludedInfoLabel: string;
  manageLabel: string;
  children?: ReactNode;
  warning?: string | null;
}

/** Pool size / excluded count summary with a link to the exclusions in Settings. */
export function PoolSummary({ poolLabel, excludedInfoLabel, manageLabel, children, warning }: PoolSummaryProps) {
  return (
    <div className="glass-soft rounded-2xl p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] font-extrabold text-white/90">{poolLabel}</p>
        <Link
          to="/settings#excluded-items"
          className="inline-flex items-center gap-1 text-[11.5px] font-bold text-amber-200/85 transition-colors hover:text-amber-100"
        >
          {manageLabel}
          <ArrowUpRight size={13} aria-hidden="true" />
        </Link>
      </div>
      {children && <div className="mt-2 text-[11.5px] leading-relaxed text-[#9299a8]">{children}</div>}
      <p className="mt-1.5 text-[11.5px] font-semibold text-[#7f8798]">
        {excludedInfoLabel}
      </p>
      {warning && (
        <p className="mt-2.5 flex items-start gap-2 rounded-xl border border-amber-300/25 bg-amber-300/[0.08] px-3 py-2 text-[11.5px] font-semibold leading-relaxed text-amber-100/90">
          <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
          <span>{warning}</span>
        </p>
      )}
    </div>
  );
}

interface ResultShellProps {
  children: ReactNode;
  className?: string;
}

/** Wrapper for the right-hand result column so every generator shares the same rhythm. */
export function ResultShell({ children, className = '' }: ResultShellProps) {
  return <div className={`flex min-w-0 flex-col gap-4 ${className}`}>{children}</div>;
}
