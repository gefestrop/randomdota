import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useToastStore, type ToastTone } from '../store/useToastStore';
import { useT } from '../lib/i18n';

const TONE_STYLES: Record<ToastTone, { border: string; icon: string; Icon: typeof Info }> = {
  default: { border: 'border-white/15', icon: 'text-[#d9b36c]', Icon: Info },
  success: { border: 'border-emerald-400/40', icon: 'text-emerald-300', Icon: CheckCircle2 },
  error: { border: 'border-rose-400/45', icon: 'text-rose-300', Icon: AlertTriangle },
  info: { border: 'border-sky-400/40', icon: 'text-sky-300', Icon: Info },
};

export function Toaster() {
  const toasts = useToastStore((state) => state.toasts);
  const dismiss = useToastStore((state) => state.dismiss);
  const { t } = useT();

  return (
    <div
      className="pointer-events-none fixed inset-x-3 bottom-4 z-[90] flex flex-col items-center gap-2 sm:inset-x-auto sm:right-5 sm:bottom-5 sm:items-end"
      role="status"
      aria-live="polite"
    >
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const tone = TONE_STYLES[toast.tone];
          const Icon = tone.Icon;
          return (
            <motion.div
              key={toast.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.96 }}
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
              className={`glass-strong pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-2xl border px-4 py-3 ${tone.border}`}
            >
              <Icon size={18} className={`mt-0.5 shrink-0 ${tone.icon}`} aria-hidden="true" />
              <p className="flex-1 text-sm font-semibold leading-snug text-white/90">{toast.message}</p>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                className="icon-btn h-7 w-7 rounded-lg"
                aria-label={t('common.close')}
              >
                <X size={14} />
              </button>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
