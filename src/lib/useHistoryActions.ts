import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import type { HistoryEntry, HistoryPayload } from '../../shared/types';
import { useGeneratorStore } from '../store/useGeneratorStore';
import { toast } from '../store/useToastStore';
import { useT } from './i18n';
import { useFeedback } from './useFeedback';

export function routeForPayloadMode(mode: HistoryPayload['mode']): string {
  return mode === 'challenge' ? '/challenges' : `/randomizer?mode=${mode}`;
}

/**
 * Replays a history entry in the generator store and navigates to the matching
 * tool. `repeat` rerolls with the same settings, `exact` restores the saved
 * result.
 */
export function useHistoryActions(): {
  repeat: (entry: HistoryEntry) => boolean;
  exact: (entry: HistoryEntry) => boolean;
} {
  const { t } = useT();
  const navigate = useNavigate();
  const feedback = useFeedback();

  const repeat = useCallback(
    (entry: HistoryEntry): boolean => {
      const code = useGeneratorStore.getState().replayHistory(entry, false);
      if (!feedback(code)) return false;
      toast(t('toast.rerolled'), 'success');
      navigate(routeForPayloadMode(entry.payload.mode));
      return true;
    },
    [feedback, navigate, t],
  );

  const exact = useCallback(
    (entry: HistoryEntry): boolean => {
      const code = useGeneratorStore.getState().replayHistory(entry, true);
      if (!feedback(code)) return false;
      toast(t('toast.replayed'), 'success');
      navigate(routeForPayloadMode(entry.payload.mode));
      return true;
    },
    [feedback, navigate, t],
  );

  return { repeat, exact };
}
