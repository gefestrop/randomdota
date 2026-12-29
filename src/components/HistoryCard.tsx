import { Flame, History as HistoryIcon, Layers, Package, RotateCcw, Trash2, UserRound, type LucideIcon } from 'lucide-react';
import type { HistoryEntry } from '../../shared/types';
import { formatDateTime, formatFullDateTime, relativeTime } from '../lib/format';
import { useT } from '../lib/i18n';
import { useNow } from '../lib/useNow';

const TYPE_META: Record<HistoryEntry['type'], { icon: LucideIcon; tile: string; chip: string }> = {
  items: { icon: Package, tile: 'border-amber-300/25 bg-amber-300/10 text-amber-200', chip: 'chip-gold' },
  hero: { icon: UserRound, tile: 'border-sky-400/25 bg-sky-400/10 text-sky-200', chip: 'chip-arcane' },
  build: { icon: Layers, tile: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-200', chip: 'chip-success' },
  challenge: { icon: Flame, tile: 'border-rose-400/25 bg-rose-400/10 text-rose-200', chip: 'chip-ember' },
};

interface HistoryCardProps {
  entry: HistoryEntry;
  onRepeat: (entry: HistoryEntry) => void;
  onExact: (entry: HistoryEntry) => void;
  onDelete: (entry: HistoryEntry) => void;
}

/** One generation record: type, localized title/subtitle, time and replay actions. */
export function HistoryCard({ entry, onRepeat, onExact, onDelete }: HistoryCardProps) {
  const { t, language, locale } = useT();
  const now = useNow(30_000);
  const meta = TYPE_META[entry.type];
  const Icon = meta.icon;
  const title = language === 'ru' ? entry.titleRu : entry.titleEn;
  const subtitle = language === 'ru' ? entry.subtitleRu : entry.subtitleEn;

  return (
    <article className="glass glass-hover flex flex-col gap-3.5 rounded-2xl p-4 sm:flex-row sm:items-center">
      <div className="flex min-w-0 flex-1 items-start gap-3.5">
        <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border ${meta.tile}`}>
          <Icon size={19} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`chip ${meta.chip} !min-h-[1.5rem] !px-2.5 !text-[0.65rem]`}>{t(`type.${entry.type}`)}</span>
            <span className="text-[11px] font-semibold text-[#9299a8]" title={formatFullDateTime(entry.createdAt, locale)}>
              {relativeTime(entry.createdAt, now, t)} · {formatDateTime(entry.createdAt, locale)}
            </span>
          </div>
          <h3 className="mt-1.5 truncate text-[0.95rem] font-extrabold leading-snug text-white" title={title}>
            {title}
          </h3>
          <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[#9aa3b5]">{subtitle}</p>
        </div>
      </div>

      <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">
        <button
          type="button"
          className="btn btn-sm btn-secondary"
          onClick={() => onRepeat(entry)}
          title={t('history.repeatHint')}
        >
          <RotateCcw size={14} aria-hidden="true" />
          {t('history.repeat')}
        </button>
        <button type="button" className="btn btn-sm btn-secondary" onClick={() => onExact(entry)} title={t('history.exactHint')}>
          <HistoryIcon size={14} aria-hidden="true" />
          {t('history.exact')}
        </button>
        <button
          type="button"
          className="icon-btn hover:!border-rose-400/45 hover:!bg-rose-500/15 hover:!text-rose-200"
          onClick={() => onDelete(entry)}
          aria-label={t('common.delete')}
          title={t('common.delete')}
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}
