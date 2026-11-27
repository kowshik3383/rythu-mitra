export type Observation = { date: string; modal: number };
const dayMs = 86_400_000;
const window = 7;
export const method = 'ma7_calendar_residual_p10_p90_v1';

export function addDays(day: string, days: number) {
  return new Date(Date.parse(day) + days * dayMs).toISOString().slice(0, 10);
}

export function indiaDay(now = new Date()) {
  return new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);
}

function average(values: Observation[]) {
  return values.reduce((sum, value) => sum + value.modal, 0) / values.length;
}

export function quantile(values: number[], probability: number) {
  const sorted = [...values].sort((a, b) => a - b);
  const index = (sorted.length - 1) * probability;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (index - lower);
}

export function estimate(history: Observation[], today: string) {
  const rows = history.filter((row) => row.date <= today && row.modal > 0).sort((a, b) => a.date.localeCompare(b.date));
  const last = rows.at(-1);
  if (!last || last.date < addDays(today, -3) || rows.length < window + 10) return [];
  const byDate = new Map(rows.map((row) => [row.date, row.modal]));
  const yhat = average(rows.slice(-window));
  const forecasts = [];
  for (let i = 1; i <= 7; i++) {
    const target = addDays(today, i);
    const distance = (Date.parse(target) - Date.parse(last.date)) / dayMs;
    const residuals: number[] = [];
    for (let j = window - 1; j < rows.length - 1; j++) {
      const actual = byDate.get(addDays(rows[j].date, distance));
      if (actual !== undefined) residuals.push(actual - average(rows.slice(j - window + 1, j + 1)));
    }
    if (residuals.length < 10) return [];
    const cents = (value: number) => Math.round(value * 100) / 100;
    forecasts.push({ target_date: target, yhat: cents(yhat), lo: cents(Math.max(0, Math.min(yhat, yhat + quantile(residuals, 0.1)))),
      hi: cents(Math.max(yhat, yhat + quantile(residuals, 0.9))), method, observed_date: last.date });
  }
  return forecasts;
}
