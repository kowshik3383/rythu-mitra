import assert from 'node:assert/strict';
import test from 'node:test';
import { addDays, estimate, indiaDay } from '../supabase/functions/ingest-forecast-push/forecast.ts';
import { aggregatePrices, parseRecord } from '../supabase/functions/ingest-forecast-push/agmarknet.ts';
import { numberClips } from '../lib/number-clips.ts';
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
