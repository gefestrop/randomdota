import { useCallback } from 'react';
import type { GeneratorErrorCode } from './generators';
import { useT, type TranslationKey } from './i18n';
import { sfx } from './sound';
import { toast } from '../store/useToastStore';

/**
 * Turns a GeneratorErrorCode returned by the generator store into a localized
 * error toast + sound. Returns true when the action succeeded.
 */
export function useFeedback(): (code: GeneratorErrorCode | null) => boolean {
  const { t } = useT();
  return useCallback(
    (code: GeneratorErrorCode | null): boolean => {
      if (!code) return true;
      sfx.error();
      toast(t(`errors.${code}` as TranslationKey), 'error');
      return false;
    },
    [t],
  );
}
