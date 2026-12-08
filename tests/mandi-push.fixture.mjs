import assert from 'node:assert/strict';

// Standalone Deno fixture: intercept both the Edge handler and outbound fetch.
let handler;
Deno.serve = (serve) => { handler = serve; };
for (const [k, v] of Object.entries({
  JOB_SECRET: 'test-only-fixture-secret-with-32-characters',
  SUPABASE_URL: 'https://database.invalid',
  SUPABASE_SERVICE_ROLE_KEY: 'dummy-service-key',
  AGMARKNET_API_KEY: 'dummy-source-key',
  AGMARKNET_STATES: 'Telangana',
  AGMARKNET_RESOURCE_ID: 'fixture',
  EXPO_ACCESS_TOKEN: '',
})) Deno.env.set(k, v);
const calls = [];
const row = { state: 'Telangana', district: 'Warangal', market: 'Warangal APMC',
  commodity: 'Dry Chillies', arrival_date: new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata' }),
  min_price: '14000', max_price: '25551', modal_price: '21500', variety: '3rd Sort' };
let failure = 400;
globalThis.fetch = async (input, init) => {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (url.hostname === 'api.data.gov.in') {
    const sameRow = url.searchParams.get('filters[commodity]') === 'Dry Chillies' && url.searchParams.get('offset') === '0';
    return Response.json({ status: 'ok', records: sameRow ? [row] : [] });
  }
  if (url.hostname === 'exp.host') {
    calls.push(['push-failure', failure]);
    if (failure === 'timeout') throw new DOMException('Simulated timeout', 'TimeoutError');
    return new Response(null, { status: failure });
  }
  if (url.hostname !== 'database.invalid') throw Error('Unexpected fixture request: ' + url.hostname);
  const path = url.pathname.split('/').at(-1);
  const method = init?.method ?? 'GET';
  const body = init?.body ? JSON.parse(init.body) : null;
  calls.push([path, method, body, url.searchParams.get('owner')]);
  if (path === 'try_mandi_job') return Response.json(true);
  if (path === 'queue_mandi_alerts') return Response.json(1);
  if (path === 'claim_mandi_push') return Response.json([{ id: 'event', device_id: 'device', target_token: 'fake', message: 'fixture' }]);
  if (method === 'GET' && path === 'prices') return Response.json([]);
  if (method === 'POST' && ['markets', 'prices', 'prune_mandi_data'].includes(path) ||
      method === 'PATCH' && ['mandi_job_runs', 'alert_events'].includes(path)) {
    return new Response(null, { status: 204 });
  }
  throw new Error(`Unexpected fixture operation: ${method} ${path}`);
};
await import('../supabase/functions/ingest-forecast-push/index.ts');
for (failure of [400, 'timeout']) {
  calls.length = 0;
  const response = await handler(new Request('http://localhost', { method: 'POST',
    headers: { 'x-job-secret': Deno.env.get('JOB_SECRET') }, body: JSON.stringify({ mode: 'daily' }) }));
  assert.equal(response.status, 500);
  const lease = calls.find(([path]) => path === 'try_mandi_job')[2];
  const importAt = calls.findIndex(([path, method, body, owner]) => path === 'mandi_job_runs' && method === 'PATCH' &&
    body?.last_successful_import_at && owner === 'eq.' + lease.job_owner);
  const pushAt = calls.findIndex(([path]) => path === 'push-failure');
  assert.ok(importAt >= 0 && importAt < pushAt, JSON.stringify(calls));
  const final = calls.find(([path, method, body]) => path === 'mandi_job_runs' && method === 'PATCH' && body?.outcome === 'error');
  assert.equal(final[2].last_successful_import_at, undefined);
  const event = calls.find(([path]) => path === 'alert_events');
  if (failure === 400) assert.deepEqual([event[2].status, event[2].error_code], ['failed', 'ExpoHTTP400']);
  else assert.equal(event, undefined);
}
console.log('PASS: import timestamp written before rejected and timed-out push; job outcome stays error');
