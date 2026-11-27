import { addDays } from './forecast.ts';
export type Crop = 'chilli' | 'cotton';
export type RecordRow = Record<string, unknown>;
export const cropByCommodity: Record<string, Crop> = { 'Dry Chillies': 'chilli', Cotton: 'cotton' };
export const defaultResource = '9ef84268-d588-465a-a308-a864a43d0070';

function clean(value: unknown) {
  return String(value ?? '').trim().replace(/\s+/g, ' ');
}

function numeric(value: unknown) {
  const raw = clean(value).replace(/,/g, '');
  return /^\d+(\.\d{1,2})?$/.test(raw) ? Number(raw) : NaN;
}

export function parseRecord(raw: RecordRow) {
  const fields = Object.fromEntries(Object.entries(raw).map(([key, value]) => [key.toLowerCase().replace(/\s+/g, '_'), value]));
  const state = clean(fields.state);
  const district = clean(fields.district);
  const market = clean(fields.market);
  const crop = Object.entries(cropByCommodity).find(([name]) => name.toLowerCase() === clean(fields.commodity).toLowerCase())?.[1];
  const rawDate = clean(fields.arrival_date);
  const match = /^(\d{2})[/-](\d{2})[/-](\d{4})$/.exec(rawDate);
  const date = match ? `${match[3]}-${match[2]}-${match[1]}` : rawDate;
  const time = Date.parse(date);
  const min = numeric(fields.min_price);
  const max = numeric(fields.max_price);
  const modal = numeric(fields.modal_price);
  if (!crop || !state || !district || !market || [state, district, market].some((name) => name.includes('|')) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(time) || new Date(time).toISOString().slice(0, 10) !== date ||
      !(min >= 1 && min <= modal && modal <= max && max <= 10_000_000)) return null;
  return { date, crop, mandi: `${state}|${district}|${market}`, district, state, min, max, modal };
}

type ObservationRow = NonNullable<ReturnType<typeof parseRecord>>;

export function aggregatePrices(records: RecordRow[], today: string, lookbackDays = 7) {
  const groups = new Map<string, Map<string, ObservationRow>>();
  const rejected = { invalid: 0, outsideWindow: 0 };
  const earliest = addDays(today, -lookbackDays);
  for (const record of records) {
    const row = parseRecord(record);
    if (!row) { rejected.invalid++; continue; }
    if (row.date < earliest || row.date > today) { rejected.outsideWindow++; continue; }
    const key = `${row.date}|${row.crop}|${row.mandi}`;
    const rows = groups.get(key) ?? new Map();
    rows.set(`${clean(record.variety ?? record.Variety).toLowerCase()}|${clean(record.grade ?? record.Grade).toLowerCase()}|${row.min}|${row.max}|${row.modal}`, row);
    groups.set(key, rows);
  }
  const result = [];
  for (const observations of groups.values()) {
    const rows = [...observations.values()].sort((a, b) => a.modal - b.modal);
    const left = rows[Math.floor((rows.length - 1) / 2)];
    const right = rows[Math.floor(rows.length / 2)];
    result.push({ ...left, min: Math.min(...rows.map((row) => row.min)), max: Math.max(...rows.map((row) => row.max)),
      modal: Math.round((left.modal + right.modal) * 50) / 100 });
  }
  return { rows: result, rejected };
}

async function fetchPage(url: URL) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (!response.ok && response.status !== 429 && response.status < 500) throw new Error(`AgmarknetConfig:${response.status}`);
      if (!response.ok) throw new Error(`AgmarknetTemporary:${response.status}`);
      const body = await response.json();
      if (!Array.isArray(body.records) || (body.status && body.status !== 'ok')) throw new Error('AgmarknetPayload');
      return body.records as RecordRow[];
    } catch (error) {
      if (attempt === 2 || (error instanceof Error && error.message.startsWith('AgmarknetConfig:'))) {
        // Fetch errors can include the URL and its API key. Emit a fixed error.
        throw new Error('Agmarknet fetch failed');
      }
      await new Promise((resolve) => setTimeout(resolve, 400 * 2 ** attempt));
    }
  }
  throw new Error('Agmarknet fetch failed');
}

export async function fetchCommodity(apiKey: string, resource: string, state: string, commodity: string) {
  const records: RecordRow[] = [];
  const limit = 500;
  let previous = '';
  for (let offset = 0; offset < 4000; ) {
    const url = new URL(`https://api.data.gov.in/resource/${encodeURIComponent(resource)}`);
    url.search = new URLSearchParams({ 'api-key': apiKey, format: 'json', 'filters[state]': state,
      'filters[commodity]': commodity, limit: String(limit), offset: String(offset) }).toString();
    const batch = await fetchPage(url);
    if (!batch.length) return records;
    const page = JSON.stringify(batch);
    if (page === previous) throw new Error('Agmarknet pagination repeated a page');
    previous = page;
    records.push(...batch);
    offset += batch.length;
  }
  throw new Error('Agmarknet scope exceeds the daily page limit');
}
