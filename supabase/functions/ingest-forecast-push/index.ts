import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { aggregatePrices, cropByCommodity, defaultResource, fetchCommodity } from './agmarknet.ts';
import { addDays, estimate, indiaDay, type Observation } from './forecast.ts';

const env = (name: string) => Deno.env.get(name);
const jobSecret = env('JOB_SECRET');
const url = env('SUPABASE_URL');
const key = env('SUPABASE_SERVICE_ROLE_KEY');
const db = url && key ? createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) : null;
const pushBase = 'https://exp.host/--/api/v2/push';
const headers = { 'Content-Type': 'application/json', Accept: 'application/json',
  ...(env('EXPO_ACCESS_TOKEN') ? { Authorization: `Bearer ${env('EXPO_ACCESS_TOKEN')}` } : {}) };
type DB = NonNullable<typeof db>;
type MarketHistory = { crop: string; mandi: string; observations: Observation[] };
type Push = { id: string; device_id: string; target_token: string; message: string };
type ExpoResult = { status: 'ok' | 'error'; id?: string; details?: { error?: string } };
type ReceiptRow = Pick<Push, 'id' | 'device_id' | 'target_token'> & { ticket_id: string };

function checked<T>(result: { data: T; error: { code?: string } | null }) {
  if (result.error) throw new Error(`Database operation failed (${result.error.code ?? 'unknown'})`);
  return result.data;
}

function chunks<T>(values: T[], size: number) {
  const groups: T[][] = [];
  for (let i = 0; i < values.length; i += size) groups.push(values.slice(i, i + size));
  return groups;
}

async function daily(client: DB) {
  const apiKey = env('AGMARKNET_API_KEY');
  if (!apiKey) throw new Error('AGMARKNET_API_KEY is missing');
  const today = indiaDay();
  const started = new Date().toISOString();
  const resource = env('AGMARKNET_RESOURCE_ID') || defaultResource;
  const states = [...new Set((env('AGMARKNET_STATES') || 'Andhra Pradesh,Telangana').split(',').map((state) => state.trim()).filter(Boolean))];
  if (!states.length || states.length > 4) throw new Error('Configure one to four Agmarknet states');
  const results = await Promise.all(states.flatMap((state) => Object.keys(cropByCommodity).map((commodity) => fetchCommodity(apiKey, resource, state, commodity))));
  const { rows, rejected } = aggregatePrices(results.flat(), today);
  const markets = new Map(rows.map(({ crop, mandi, district, state }) => [`${crop}|${mandi}`, { crop, mandi, district, state }]));
  for (const batch of chunks([...markets.values()], 300)) checked(await client.from('markets').upsert(batch, { onConflict: 'crop,mandi' }));
  for (const batch of chunks(rows, 300)) checked(await client.from('prices').upsert(batch.map(({ state: _state, ...row }) => row), { onConflict: 'date,crop,mandi' }));

  const history = new Map<string, MarketHistory>();
  for (let offset = 0; ; offset += 500) {
    const batch = checked(await client.from('prices').select('crop,mandi,date,modal').gte('date', addDays(today, -100)).lte('date', today)
      .order('date').order('crop').order('mandi').range(offset, offset + 499)) ?? [];
    for (const row of batch) {
      const key = `${row.crop}|${row.mandi}`;
      const series: MarketHistory = history.get(key) ?? { crop: row.crop, mandi: row.mandi, observations: [] };
      series.observations.push({ date: row.date, modal: Number(row.modal) });
      history.set(key, series);
    }
    if (batch.length < 500) break;
  }
  const forecasts = [...history.values()].flatMap(({ crop, mandi, observations }) => estimate(observations, today)
    .map((row) => ({ ...row, crop, mandi, generated_at: started })));
  for (const batch of chunks(forecasts, 300)) checked(await client.from('forecasts').upsert(batch, { onConflict: 'crop,mandi,target_date' }));
  const queued = checked(await client.rpc('queue_mandi_alerts', { job_day: today, run_started: started }));
  checked(await client.rpc('prune_mandi_data'));
  return { prices: rows.length, rejected, forecasts: forecasts.length, matchedAlerts: queued };
}

async function callExpo(path: 'send' | 'getReceipts', payload: unknown) {
  return fetch(`${pushBase}/${path}`, { method: 'POST', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(9000) });
}

async function invalidateToken(client: DB, row: Pick<Push, 'device_id' | 'target_token'>) {
  checked(await client.from('devices').update({ expo_push_token: null }).eq('id', row.device_id).eq('expo_push_token', row.target_token));
}

async function finish(client: DB, row: Pick<Push, 'id'>, status: string, error: string | null = null, ticketId: string | null = null) {
  checked(await client.from('alert_events').update({ status, updated_at: new Date().toISOString(), error_code: error,
    ticket_id: ticketId, ...(status === 'ticketed' ? {} : { target_token: null }) }).eq('id', row.id));
}

async function sendPushes(client: DB, deadline: number) {
  let sent = 0;
  for (let batchNumber = 0; batchNumber < 10 && Date.now() < deadline - 15_000; batchNumber++) {
    const rows = checked(await client.rpc('claim_mandi_push')) as Push[];
    if (!rows.length) break;
    const response = await callExpo('send', rows.map((row) => ({ to: row.target_token, title: 'రైతు మిత్ర', body: row.message,
      sound: 'default', channelId: 'mandi-alerts', ttl: 86400, data: { screen: 'alerts', eventId: row.id } })));
    if (response.status === 429) {
      checked(await client.from('alert_events').update({ status: 'queued', updated_at: new Date().toISOString() }).in('id', rows.map((row) => row.id)));
      break;
    }
    if (!response.ok) {
      if (response.status < 500) await Promise.all(rows.map((row) => finish(client, row, 'failed', `ExpoHTTP${response.status}`)));
      throw new Error(`Expo send HTTP ${response.status}`);
    }
    const { data } = await response.json() as { data?: ExpoResult[] };
    if (!Array.isArray(data) || data.length !== rows.length) throw new Error('Expo returned inconsistent tickets');
    for (const page of chunks(rows.map((row, index) => ({ row, result: data[index] })), 15)) {
      await Promise.all(page.map(async ({ row, result }) => {
        if (result.status === 'ok' && result.id) await finish(client, row, 'ticketed', null, result.id);
        else {
          const error = result.details?.error ?? 'ExpoTicketFailed';
          if (error === 'DeviceNotRegistered') await invalidateToken(client, row);
          await finish(client, row, 'failed', error);
        }
      }));
    }
    sent += rows.length;
  }
  return sent;
}

async function settleReceipts(client: DB) {
  const now = Date.now();
  const iso = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
  checked(await client.from('alert_events').update({ status: 'expired', target_token: null,
    error_code: 'QueueOrReceiptExpired', updated_at: iso(0) }).in('status', ['queued', 'ticketed']).lt('sent_at', iso(1440)));
  checked(await client.from('alert_events').update({ status: 'failed', target_token: null,
    error_code: 'UnknownSendOutcome', updated_at: iso(0) }).eq('status', 'sending').lt('updated_at', iso(10)));
  const rows = checked(await client.from('alert_events').select('id,device_id,target_token,ticket_id').eq('status', 'ticketed')
    .lt('updated_at', iso(15)).order('updated_at').limit(300)) as ReceiptRow[];
  if (!rows.length) return 0;
  const response = await callExpo('getReceipts', { ids: rows.map((row) => row.ticket_id) });
  if (!response.ok) throw new Error(`Expo receipts HTTP ${response.status}`);
  const { data } = await response.json() as { data?: Record<string, ExpoResult> };
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('Expo receipts payload is missing');
  for (const page of chunks(rows, 20)) {
    await Promise.all(page.map(async (row) => {
      const receipt = data[row.ticket_id];
      if (!receipt) {
        checked(await client.from('alert_events').update({ updated_at: iso(0) }).eq('id', row.id));
        return;
      }
      if (receipt.status === 'ok') await finish(client, row, 'delivered');
      else {
        const error = receipt.details?.error ?? 'ExpoReceiptFailed';
        if (error === 'DeviceNotRegistered') await invalidateToken(client, row);
        await finish(client, row, 'failed', error);
      }
    }));
  }
  return Object.keys(data).length;
}

function sameSecret(provided: string) {
  if (!jobSecret || jobSecret.length < 32 || provided.length !== jobSecret.length) return false;
  let mismatches = 0;
  for (let i = 0; i < jobSecret.length; i++) mismatches |= jobSecret.charCodeAt(i) ^ provided.charCodeAt(i);
  return mismatches === 0;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (!sameSecret(request.headers.get('x-job-secret') ?? '')) return new Response(null, { status: 401 });
  if (!db) return Response.json({ error: 'Backend configuration missing' }, { status: 503 });
  const input = await request.json().catch(() => null);
  const mode = input?.mode;
  if (mode !== 'daily' && mode !== 'receipts') return Response.json({ error: 'Invalid mode' }, { status: 400 });
  const owner = crypto.randomUUID();
  const deadline = Date.now() + 115_000;
  let acquired = false;
  let outcome = 'error';
  try {
    acquired = checked(await db.rpc('try_mandi_job', { job_name: mode, job_owner: owner }));
    if (!acquired) return Response.json({ mode, skipped: 'lease held' });
    let work: Awaited<ReturnType<typeof daily>> | { receipts: number };
    if (mode === 'daily') {
      const imported = await daily(db);
      work = imported;
      if (imported.prices > 0) {
        checked(await db.from('mandi_job_runs').update({ last_successful_import_at: new Date().toISOString() })
          .eq('job', mode).eq('owner', owner));
      }
    } else {
      work = { receipts: await settleReceipts(db) };
    }
    const sentToExpo = await sendPushes(db, deadline);
    outcome = 'ok';
    console.log(JSON.stringify({ mode, ...work, sentToExpo }));
    return Response.json({ mode, ...work, sentToExpo });
  } catch (error) {
    console.error(mode, error instanceof Error ? error.message : 'Job failed');
    return Response.json({ error: `${mode} job failed` }, { status: 500 });
  } finally {
    if (acquired) {
      const at = new Date().toISOString();
      const { error } = await db.from('mandi_job_runs').update({ outcome, finished_at: at, lease_until: at }).eq('job', mode).eq('owner', owner);
      if (error) console.error('Job lease release failed', error.code);
    }
  }
});
