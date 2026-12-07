import { formatNumber } from './dates.ts';
import { numberClips } from './number-clips.ts';
import type { CachedSnapshot, Snapshot } from './types';

type PriceLoad = {
  read: () => Promise<CachedSnapshot | null>;
  fetch: () => Promise<Snapshot>;
  isCurrent: () => boolean;
  showSaved: (snapshot: CachedSnapshot) => void;
  showOnline: (snapshot: CachedSnapshot) => void;
  showError: () => void;
  save: (snapshot: CachedSnapshot) => Promise<void>;
  now?: () => Date;
};

export async function loadMarketPrice({
  read, fetch, isCurrent, showSaved, showOnline, showError, save, now = () => new Date(),
}: PriceLoad) {
  const cached = await read();
  if (!isCurrent()) return;
  if (cached) showSaved(cached);

  let snapshot: Snapshot;
  try {
    snapshot = await fetch();
  } catch {
    if (isCurrent()) showError();
    return;
  }
  if (!isCurrent()) return;
  const updated = { ...snapshot, updatedAt: now().toISOString() };
  showOnline(updated);
  await save(updated).catch(console.warn);
}

export function priceQuote(value: number, cropName: string, rupees: string, perQuintal: string, cropClip: string) {
  const amount = formatNumber(value);
  // Speak the rounded amount shown on screen in both playback modes.
  const clips = numberClips(Number(amount.replaceAll(',', '')));
  return {
    amount,
    speech: `${cropName}. ${amount} ${rupees} ${perQuintal}.`,
    clips: [cropClip, ...clips, 'rupees', 'per-quintal'],
  };
}
