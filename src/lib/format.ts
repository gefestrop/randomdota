import type { Language, Translator } from './i18n';

const numberFormatters = new Map<string, Intl.NumberFormat>();

export function formatNumber(value: number, locale: string): string {
  const key = locale;
  let formatter = numberFormatters.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    numberFormatters.set(key, formatter);
  }
  return formatter.format(value);
}

export function formatCost(cost: number | null | undefined, locale: string, freeLabel = '—'): string {
  if (cost === null || cost === undefined) return freeLabel;
  if (cost === 0) return freeLabel;
  return formatNumber(cost, locale);
}

export function formatDateTime(value: string | number, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatFullDateTime(value: string | number, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDuration(ms: number | null | undefined, locale: string): string {
  if (ms === null || ms === undefined || !Number.isFinite(ms)) return '—';
  if (ms < 1000) return `${Math.round(ms)} ${locale.startsWith('ru') ? 'мс' : 'ms'}`;
  return `${(ms / 1000).toLocaleString(locale, { maximumFractionDigits: 2 })} ${locale.startsWith('ru') ? 'с' : 's'}`;
}

export function relativeTime(value: string | number, now: number, t: Translator): string {
  const time = new Date(value).getTime();
  if (Number.isNaN(time)) return '—';
  const diffMinutes = Math.round((now - time) / 60_000);
  const abs = Math.abs(diffMinutes);
  const future = diffMinutes < 0;
  if (abs < 1) return t('time.justNow');
  if (abs < 60) return future ? t('time.inMinutes', { n: abs }) : t('time.minutesAgo', { n: abs });
  const hours = Math.round(abs / 60);
  if (hours < 48) return future ? t('time.inHours', { n: hours }) : t('time.hoursAgo', { n: hours });
  const days = Math.round(hours / 24);
  return future ? t('time.inDays', { n: days }) : t('time.daysAgo', { n: days });
}

export function initials(name: string): string {
  const words = name
    .replace(/[^\p{L}\p{N}\s'-]/gu, ' ')
    .split(/[\s'-]+/)
    .filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to the legacy approach below.
  }
  try {
    if (typeof document === 'undefined') return false;
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-1000px';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/** Returns the localized "N items" style word for Russian plural rules. */
export function pluralRu(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

export function itemImageUrl(item: { key: string; image: string | null }): string {
  if (item.image) return item.image;
  return `https://cdn.cloudflare.steamstatic.com/apps/dota2/images/dota_react/items/${item.key}.png`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function formatLocalizedDate(value: number, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }).format(value);
}

export function languageLabel(language: Language): string {
  return language === 'ru' ? 'RU' : 'EN';
}
