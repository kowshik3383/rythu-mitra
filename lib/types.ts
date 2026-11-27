export type Crop = 'chilli' | 'cotton';
export type Market = { crop: Crop; mandi: string; district: string; state: string };
export type Price = { date: string; min: number; max: number; modal: number };
export type Forecast = { target_date: string; yhat: number; lo: number; hi: number; method: string; generated_at: string; observed_date: string };
export type Snapshot = { prices: Price[]; latest: Price | null; forecasts: Forecast[] };
export type CachedSnapshot = Snapshot & { updatedAt: string };
export type Direction = 'above' | 'below';
export type RuleType = 'target' | 'forecast';
export type RuleInput = { crop: Crop; mandi: string; type: RuleType; direction: Direction; threshold: number };
export type Rule = RuleInput & { id: string; active: boolean; last_fired_at: string | null };
export type EventStatus = 'in_app' | 'queued' | 'sending' | 'ticketed' | 'delivered' | 'failed' | 'expired';
export type AlertEvent = { id: string; crop: Crop; mandi: string; kind: 'target' | 'rise' | 'fall'; amount: number; sent_at: string; message: string; status: EventStatus };

export function marketLabel(id: string) {
  return id.split('|').at(-1) ?? id;
}
