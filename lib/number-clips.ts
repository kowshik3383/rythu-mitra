const scales = [
  { size: 10_000_000, singular: 'one-crore', plural: 'crores' },
  { size: 100_000, singular: 'one-lakh', plural: 'lakhs' },
  { size: 1_000, singular: 'one-thousand', plural: 'thousands' },
  { size: 100, singular: 'one-hundred', plural: 'hundreds' },
] as const;

function integerClips(value: number): string[] {
  for (const { size, singular, plural } of scales) {
    if (value < size) continue;
    const count = Math.floor(value / size);
    const remainder = value % size;
    const high = count === 1 ? [singular] : [...integerClips(count), plural];
    return remainder ? [...high, ...integerClips(remainder)] : high;
  }
  const ones = value % 10;
  return value < 20 || !ones ? [`n${value}`] : [`n${value - ones}`, `n${ones}`];
}

export function numberClips(value: number) {
  if (!Number.isFinite(value) || value < 0 || value >= 1_000_000_000) return [];
  const [whole, fraction] = value.toFixed(2).split('.');
  const digits = fraction.replace(/0+$/, '');
  const clips = integerClips(Number(whole));
  return digits ? [...clips, 'decimal', ...Array.from(digits, (digit) => `n${digit}`)] : clips;
}
