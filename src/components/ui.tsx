import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, Search, X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { useT } from '../lib/i18n';

/* ------------------------------- PageHeader ------------------------------ */

interface PageHeaderProps {
  eyebrow: string;
  title: ReactNode;
  accent?: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  align?: 'left' | 'center';
}

export function PageHeader({ eyebrow, title, accent, subtitle, children, align = 'left' }: PageHeaderProps) {
  return (
    <header className={`reveal relative mb-8 sm:mb-10 ${align === 'center' ? 'mx-auto max-w-3xl text-center' : 'max-w-4xl'}`}>
      <span className={`eyebrow ${align === 'center' ? 'eyebrow-center justify-center' : ''}`}>{eyebrow}</span>
      <h1 className="mt-4 font-display text-[1.9rem] font-extrabold leading-[1.08] tracking-[-0.02em] text-white sm:text-4xl lg:text-[2.9rem]">
        <span className="text-steel-gradient">{title}</span>
        {accent && (
          <>
            <br className="hidden sm:block" />{' '}
            <span className="text-ember-gradient">{accent}</span>
          </>
        )}
      </h1>
      {subtitle && (
        <p className={`mt-4 text-[0.95rem] leading-relaxed text-[#a3aabb] sm:text-base ${align === 'center' ? 'mx-auto max-w-2xl' : 'max-w-2xl'}`}>
          {subtitle}
        </p>
      )}
      {children && <div className="mt-6">{children}</div>}
    </header>
  );
}

/* --------------------------------- Modal --------------------------------- */

interface ModalProps {
  open: boolean;
  onClose: () => void;
  children?: ReactNode;
  title?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  ariaLabel?: string;
}

const MODAL_SIZES: Record<NonNullable<ModalProps['size']>, string> = {
  sm: 'sm:max-w-md',
  md: 'sm:max-w-xl',
  lg: 'sm:max-w-3xl',
};

export function Modal({ open, onClose, children, title, size = 'md', ariaLabel }: ModalProps) {
  const { t } = useT();
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    const focusTimer = window.setTimeout(() => panel?.focus(), 30);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.offsetParent !== null || element === document.activeElement);
      if (focusables.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.body.style.overflow = previousOverflow;
      previous?.focus?.();
    };
  }, [open]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center sm:p-6">
          <motion.div
            className="absolute inset-0 bg-[#04060c]/75 backdrop-blur-md"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={() => onCloseRef.current()}
            aria-hidden="true"
          />
          <motion.div
            ref={panelRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel ?? (typeof title === 'string' ? title : undefined)}
            initial={{ opacity: 0, y: 26, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 18, scale: 0.97, transition: { duration: 0.2, ease: 'easeIn' } }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            className={`glass-strong relative z-10 max-h-[92dvh] w-full overflow-y-auto rounded-t-[1.75rem] p-5 pb-7 outline-none sm:max-h-[88vh] sm:rounded-[1.75rem] sm:p-6 ${MODAL_SIZES[size]}`}
          >
            <button
              type="button"
              onClick={() => onCloseRef.current()}
              className="icon-btn absolute right-4 top-4 z-30"
              aria-label={t('common.close')}
            >
              <X size={17} />
            </button>
            {title && (
              <h2 className="mb-4 pr-11 font-display text-lg font-extrabold leading-snug text-white sm:text-xl">{title}</h2>
            )}
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

/* ----------------------------- ConfirmDialog ----------------------------- */

interface ConfirmDialogProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'danger' | 'primary';
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel,
  tone = 'danger',
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useT();
  return (
    <Modal open={open} onClose={onCancel} size="sm" ariaLabel={title}>
      <div className="flex flex-col items-start gap-4 pt-2">
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-2xl border ${
            tone === 'danger' ? 'border-rose-400/35 bg-rose-500/15 text-rose-300' : 'border-amber-300/35 bg-amber-400/15 text-amber-200'
          }`}
        >
          <AlertTriangle size={22} aria-hidden="true" />
        </span>
        <div>
          <h2 className="font-display text-lg font-extrabold leading-snug text-white">{title}</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#a3aabb]">{description}</p>
        </div>
        <div className="mt-2 flex w-full flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-secondary" onClick={onCancel}>
            {cancelLabel ?? t('common.cancel')}
          </button>
          <button
            type="button"
            className={`btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}`}
            onClick={() => {
              onConfirm();
              onCancel();
            }}
          >
            {confirmLabel ?? t('common.confirm')}
          </button>
        </div>
      </div>
    </Modal>
  );
}

/* --------------------------------- Toggle -------------------------------- */

interface ToggleProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
  disabled?: boolean;
  compact?: boolean;
}

export function Toggle({ checked, onChange, label, hint, disabled = false, compact = false }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={`group flex w-full items-center justify-between gap-4 rounded-2xl border text-left transition-all duration-200 ${
        compact ? 'px-3.5 py-2.5' : 'px-4 py-3.5'
      } ${
        checked
          ? 'border-amber-300/30 bg-gradient-to-r from-amber-300/[0.11] via-white/[0.04] to-white/[0.02] shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
          : 'border-white/10 bg-white/[0.035] hover:border-white/20 hover:bg-white/[0.06]'
      } disabled:cursor-not-allowed disabled:opacity-50`}
    >
      <span className="min-w-0">
        <span className="block text-sm font-bold text-white/90">{label}</span>
        {hint && <span className="mt-0.5 block text-xs leading-relaxed text-[#9299a8]">{hint}</span>}
      </span>
      <span
        aria-hidden="true"
        className={`relative h-6 w-11 shrink-0 rounded-full border transition-colors duration-300 ${
          checked ? 'border-amber-200/50 bg-gradient-to-r from-[#f2d49a] to-[#d9b36c]' : 'border-white/12 bg-white/10'
        }`}
      >
        <span
          className={`absolute top-1/2 h-[18px] w-[18px] -translate-y-1/2 rounded-full bg-white shadow-[0_2px_8px_rgba(0,0,0,0.45)] transition-all duration-300 ${
            checked ? 'left-[22px]' : 'left-[2px] bg-white/70'
          }`}
        />
      </span>
    </button>
  );
}

/* ------------------------------ SearchInput ------------------------------ */

interface SearchInputProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
}

export function SearchInput({ value, onChange, placeholder, ariaLabel, className = '' }: SearchInputProps) {
  const { t } = useT();
  return (
    <div className={`glass-input-wrap ${className}`}>
      <Search size={17} aria-hidden="true" />
      <input
        type="text"
        className="field pr-10"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder ?? t('common.search')}
        aria-label={ariaLabel ?? placeholder ?? t('common.search')}
        autoComplete="off"
        spellCheck={false}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2.5 flex h-7 w-7 items-center justify-center rounded-lg text-[#9299a8] transition-colors hover:bg-white/10 hover:text-white"
          aria-label={t('common.clear')}
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
}

/* ------------------------------- EmptyState ------------------------------ */

interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ icon, title, description, action, className = '' }: EmptyStateProps) {
  return (
    <div className={`glass flex flex-col items-center justify-center rounded-[1.75rem] px-6 py-14 text-center sm:py-16 ${className}`}>
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/12 bg-gradient-to-br from-white/10 to-white/[0.02] text-[#d9b36c] shadow-[0_18px_40px_-18px_rgba(217,179,108,0.55)]">
        {icon}
      </div>
      <h3 className="font-display text-lg font-extrabold text-white sm:text-xl">{title}</h3>
      {description && <p className="mt-2 max-w-md text-sm leading-relaxed text-[#9299a8]">{description}</p>}
      {action && <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{action}</div>}
    </div>
  );
}

/* ------------------------------ SectionTitle ----------------------------- */

interface SectionTitleProps {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  center?: boolean;
}

export function SectionTitle({ eyebrow, title, subtitle, action, center = false }: SectionTitleProps) {
  return (
    <div
      className={`mb-7 flex flex-col gap-4 sm:mb-9 ${
        center ? 'items-center text-center' : 'sm:flex-row sm:items-end sm:justify-between'
      }`}
    >
      <div className={center ? 'max-w-2xl' : 'max-w-2xl'}>
        {eyebrow && <span className={`eyebrow ${center ? 'eyebrow-center justify-center' : ''}`}>{eyebrow}</span>}
        <h2 className="mt-3 font-display text-2xl font-extrabold leading-tight tracking-[-0.01em] text-white sm:text-3xl">
          {title}
        </h2>
        {subtitle && <p className="mt-3 text-sm leading-relaxed text-[#9299a8] sm:text-[0.95rem]">{subtitle}</p>}
      </div>
      {action && <div className="flex shrink-0 flex-wrap items-center gap-2">{action}</div>}
    </div>
  );
}
