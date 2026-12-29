import { Clock3, Dices, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { HistoryEntry } from '../../shared/types';
import { HistoryCard } from '../components/HistoryCard';
import { ConfirmDialog, EmptyState, PageHeader } from '../components/ui';
import { useT, type TranslationKey } from '../lib/i18n';
import { useHistoryActions } from '../lib/useHistoryActions';
import { useHistoryStore } from '../lib/userHistory';
import { toast } from '../store/useToastStore';

type Filter = 'all' | HistoryEntry['type'];

const FILTERS: Array<{ id: Filter; key: TranslationKey }> = [
  { id: 'all', key: 'history.filter.all' },
  { id: 'items', key: 'type.items' },
  { id: 'hero', key: 'type.hero' },
  { id: 'build', key: 'type.build' },
  { id: 'challenge', key: 'type.challenge' },
];

export function History() {
  const { t } = useT();
  const entries = useHistoryStore((state) => state.entries);
  const { repeat, exact } = useHistoryActions();
  const [filter, setFilter] = useState<Filter>('all');
  const [confirmOpen, setConfirmOpen] = useState(false);

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: entries.length, items: 0, hero: 0, build: 0, challenge: 0 };
    for (const entry of entries) result[entry.type] += 1;
    return result;
  }, [entries]);

  const filtered = useMemo(
    () => (filter === 'all' ? entries : entries.filter((entry) => entry.type === filter)),
    [entries, filter],
  );

  const handleDelete = (entry: HistoryEntry) => {
    void useHistoryStore
      .getState()
      .remove(entry.id)
      .then(() => toast(t('history.removed'), 'default'))
      .catch(() => undefined);
  };

  const handleClear = () => {
    void useHistoryStore
      .getState()
      .clear()
      .catch(() => undefined);
    toast(t('toast.historyCleared'), 'success');
  };

  return (
    <div>
      <PageHeader eyebrow={t('history.eyebrow')} title={t('history.title')} subtitle={t('history.subtitle')} />

      <div className="mb-7 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div role="tablist" aria-label={t('nav.historyTitle')} className="segmented w-full overflow-x-auto lg:w-auto">
          {FILTERS.map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(item.id)}
                className={`segmented-item ${active ? 'is-active-ember' : ''}`}
              >
                {t(item.key)}
                <span
                  className={`inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full px-1 text-[10px] font-extrabold ${
                    active ? 'bg-white/20 text-white' : 'bg-white/[0.08] text-[#a3aabb]'
                  }`}
                >
                  {counts[item.id]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-xs font-bold text-[#9299a8]">{t('history.count', { count: filtered.length })}</span>
          {entries.length > 0 && (
            <button type="button" className="btn btn-sm btn-danger" onClick={() => setConfirmOpen(true)}>
              <Trash2 size={14} aria-hidden="true" />
              {t('history.clear')}
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Clock3 size={26} aria-hidden="true" />}
          title={t('history.emptyTitle')}
          description={t('history.emptyDesc')}
          action={
            entries.length === 0 ? (
              <Link to="/randomizer" className="btn btn-primary">
                <Dices size={17} aria-hidden="true" />
                {t('history.emptyCta')}
              </Link>
            ) : (
              <button type="button" className="btn btn-secondary" onClick={() => setFilter('all')}>
                {t('history.filter.all')}
              </button>
            )
          }
        />
      ) : (
        <div className="flex flex-col gap-3">
          {filtered.map((entry) => (
            <HistoryCard key={entry.id} entry={entry} onRepeat={repeat} onExact={exact} onDelete={handleDelete} />
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        title={t('history.clear')}
        description={t('history.clearConfirm')}
        confirmLabel={t('history.clear')}
        onConfirm={handleClear}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
