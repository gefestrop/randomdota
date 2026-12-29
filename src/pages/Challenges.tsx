import { useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChallengeBuilder } from '../components/generators/ChallengeBuilder';
import { PageHeader } from '../components/ui';
import { CHALLENGE_PRESETS } from '../lib/generators';
import { useT } from '../lib/i18n';
import { useFeedback } from '../lib/useFeedback';
import { useGeneratorStore } from '../store/useGeneratorStore';

export function Challenges() {
  const { t } = useT();
  const [searchParams, setSearchParams] = useSearchParams();
  const feedback = useFeedback();
  const applyChallengePreset = useGeneratorStore((state) => state.applyChallengePreset);
  const handledPreset = useRef<string | null>(null);
  const presetParam = searchParams.get('preset');

  // `?preset=...` (from the home page CTA) applies the preset once and rolls a challenge.
  useEffect(() => {
    if (!presetParam) {
      handledPreset.current = null;
      return;
    }
    if (handledPreset.current === presetParam) return;
    handledPreset.current = presetParam;

    const params = new URLSearchParams(searchParams);
    params.delete('preset');
    setSearchParams(params, { replace: true });

    const preset = CHALLENGE_PRESETS.find((candidate) => candidate.id === presetParam);
    if (preset) feedback(applyChallengePreset(preset.id));
  }, [presetParam, searchParams, setSearchParams, applyChallengePreset, feedback]);

  return (
    <div>
      <PageHeader
        eyebrow={t('challenges.eyebrow')}
        title={t('challenges.title')}
        accent={t('challenges.titleAccent')}
        subtitle={t('challenges.subtitle')}
      />
      <ChallengeBuilder />
    </div>
  );
}
