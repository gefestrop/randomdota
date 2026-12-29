import type { BuildMode, ChallengeResult } from '../../shared/types';

/** Stable content signature used as the favorite id for saved builds. */
export function buildSignature(heroKey: string, items: readonly string[], neutral: string | null, mode: BuildMode): string {
  return `${heroKey}|${items.join(',')}|${neutral ?? '-'}|${mode}`;
}

/** Stable content signature used as the favorite id for saved challenges. */
export function challengeSignature(result: ChallengeResult): string {
  const c = result.constraints;
  return [
    result.hero.key,
    result.items.map((item) => item.key).join(','),
    result.neutral?.key ?? '-',
    c.attribute,
    c.complexity,
    c.priceMode,
    c.categoryMode,
    c.fullInventory ? 'full' : 'short',
    c.includeNeutral ? 'neutral' : 'no-neutral',
    c.strictUnique ? 'unique' : 'duplicates',
  ].join('|');
}
