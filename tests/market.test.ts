import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays, estimate, indiaDay } from '../supabase/functions/ingest-forecast-push/forecast.ts';
import { aggregatePrices, parseRecord } from '../supabase/functions/ingest-forecast-push/agmarknet.ts';
import { numberClips } from '../lib/number-clips.ts';
import { loadMarketPrice, priceQuote } from '../lib/market-price.ts';
import { te } from '../i18n/te.ts';
import { indiaDay as clientDay } from '../lib/dates.ts';

const row = { state: 'Andhra Pradesh', district: 'Guntur', market: 'Guntur', commodity: 'Dry Chillies',
  arrival_date: '27/11/2026', min_price: '6,000', max_price: '9000', modal_price: '6600', variety: 'Other' };

test('Agmarknet uses actual dates, stable market keys and deduplicated grade medians', () => {
  assert.deepEqual(parseRecord(row), { date: '2026-11-27', crop: 'chilli', mandi: 'Andhra Pradesh|Guntur|Guntur',
    district: 'Guntur', state: 'Andhra Pradesh', min: 6000, max: 9000, modal: 6600 });
  assert.equal(parseRecord({ ...row, arrival_date: '31/11/2026' }), null);
  assert.equal(parseRecord({ ...row, modal_price: '9999' }), null);
  assert.equal(parseRecord({ ...row, commodity: 'Green Chilli' }), null);
  const { rows, rejected } = aggregatePrices([row, row, { ...row, variety: 'Medium', modal_price: '7400' },
    { ...row, arrival_date: '28/11/2026' }], '2026-11-27');
  assert.equal(rows[0].modal, 7000);
  assert.equal(rows.length, 1);
  assert.equal(rejected.outsideWindow, 1);
});

test('forecast uses seven calendar targets, horizon residuals and no invented or stale reports', () => {
  const today = '2026-11-27';
  const prices = Array.from({ length: 45 }, (_, i) => ({ date: addDays(today, i - 45), modal: 5000 + i * 40 }));
  const forecast = estimate(prices, today);
  assert.equal(forecast.length, 7);
  assert.equal(forecast[0].target_date, '2026-11-28');
  assert.equal(forecast[0].observed_date, '2026-11-26');
  assert.equal(forecast[0].yhat, 6640);
  assert.ok(forecast.every((point) => point.lo <= point.yhat && point.yhat <= point.hi));
  assert.deepEqual(estimate(prices, addDays(today, 3)), []);
  assert.deepEqual(estimate(prices.slice(-12), today), []);
});

test('India trading day switches at 18:30 UTC and the Android client matches', () => {
  const boundary = new Date('2026-11-26T18:30:00Z');
  assert.equal(indiaDay(boundary), '2026-11-27');
  assert.equal(clientDay(boundary), '2026-11-27');
});

test('Telugu clip composition preserves price digits, decimal and Indian place values', () => {
  assert.deepEqual(numberClips(0), ['n0']);
  assert.deepEqual(numberClips(120965.05), ['one-lakh', 'n20', 'thousands', 'n9', 'hundreds', 'n60', 'n5', 'decimal', 'n0', 'n5']);
  assert.deepEqual(numberClips(1000), ['one-thousand']);
  assert.deepEqual(numberClips(NaN), []);
});


test('Warangal dry-chilli source row keeps its reporting date and daily bucket', () => {
  // AgMart's Agmarknet-derived report for Warangal APMC, 4 Dec 2026, 3rd Sort.
  const reported = { ...row, state: 'Telangana', district: 'Warangal', market: 'Warangal APMC',
    arrival_date: '04/12/2026', variety: '3rd Sort', min_price: '14000', max_price: '25551', modal_price: '21500' };
  const { rows, rejected } = aggregatePrices([reported], '2026-12-07');
  assert.deepEqual(rejected, { invalid: 0, outsideWindow: 0 });
  assert.deepEqual(rows, [{ date: '2026-12-04', crop: 'chilli', mandi: 'Telangana|Warangal|Warangal APMC',
    district: 'Warangal', state: 'Telangana', min: 14000, max: 25551, modal: 21500 }]);
});

test('market load covers cold offline launch, cached launch, and reconnect', async () => {
  const oldPrice = { date: '2026-12-03', min: 14000, max: 25551, modal: 21000 };
  const newPrice = { ...oldPrice, date: '2026-12-04', modal: 21500 };
  const oldSnapshot = { latest: oldPrice, prices: [oldPrice], forecasts: [], updatedAt: '2026-12-03T14:00:00.000Z' };
  const currentSnapshot = { latest: newPrice, prices: [oldPrice, newPrice], forecasts: [] };
  const now = '2026-12-07T10:30:00.000Z';
  const events: unknown[] = [];
  const options: Parameters<typeof loadMarketPrice>[0] = {
    read: async () => null,
    fetch: async () => { throw new Error('Offline'); },
    isCurrent: () => true,
    showSaved: (snapshot) => events.push(['saved', snapshot]),
    showOnline: (snapshot) => events.push(['online', snapshot]),
    showError: () => events.push(['unavailable']),
    save: async (snapshot) => { events.push(['save', snapshot]); },
    now: () => new Date(now),
  };
  await loadMarketPrice(options);
  assert.deepEqual(events.splice(0), [['unavailable']]);
  await loadMarketPrice({ ...options, read: async () => oldSnapshot });
  assert.deepEqual(events.splice(0), [['saved', oldSnapshot], ['unavailable']]);
  await loadMarketPrice({ ...options, read: async () => oldSnapshot, fetch: async () => currentSnapshot });
  const refreshed = { ...currentSnapshot, updatedAt: now };
  assert.deepEqual(events.splice(0), [['saved', oldSnapshot], ['online', refreshed], ['save', refreshed]]);

  let current = true;
  await loadMarketPrice({ ...options, isCurrent: () => current, fetch: async () => {
    current = false;
    return currentSnapshot;
  } });
  assert.deepEqual(events, []);
});

test('Telugu quote and fallback clips use the displayed rounding and per-quintal unit', () => {
  const quote = priceQuote(21500.725, te.chilli, te.rupees, te.unit, 'chilli');
  assert.equal(quote.amount, '21,500.73');
  assert.equal(quote.speech, `${te.chilli}. 21,500.73 ${te.rupees} ${te.unit}.`);
  assert.deepEqual(quote.clips, [
    'chilli', 'n20', 'n1', 'thousands', 'n5', 'hundreds', 'decimal', 'n7', 'n3', 'rupees', 'per-quintal',
  ]);
});
