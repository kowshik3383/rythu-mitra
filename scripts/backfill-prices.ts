import { createClient } from 'npm:@supabase/supabase-js@2.119.2';
import { parse } from 'npm:csv-parse@6.2.1/sync';
import { aggregatePrices, type RecordRow } from '../supabase/functions/ingest-forecast-push/agmarknet.ts';
import { indiaDay } from '../supabase/functions/ingest-forecast-push/forecast.ts';

const path = Deno.args[0];
const url = Deno.env.get('SUPABASE_URL');
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if (!path || !url || !secret) throw new Error('Provide the CSV path, SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
const states = (Deno.env.get('AGMARKNET_STATES') ?? 'Andhra Pradesh,Telangana').split(',').map((value) => value.trim().toLowerCase());
const input = parse(await Deno.readTextFile(path), { columns: true, bom: true, skip_empty_lines: true, trim: true }) as RecordRow[];
const filtered = input.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [key.toLowerCase().replace(/\s+/g, '_'), value])))
  .filter((row) => states.includes(String(row.state ?? '').trim().toLowerCase()));
const { rows, rejected } = aggregatePrices(filtered, indiaDay(), 365);
if (!rows.length) throw new Error('No supported prices found. Check dates, headers, state names and commodities.');
const db = createClient(url, secret, { auth: { persistSession: false, autoRefreshToken: false } });
const markets = [...new Map(rows.map(({ crop, mandi, district, state }) => [`${crop}|${mandi}`, { crop, mandi, district, state }])).values()];
for (let i = 0; i < markets.length; i += 300) {
  const { error } = await db.from('markets').upsert(markets.slice(i, i + 300), { onConflict: 'crop,mandi' });
  if (error) throw new Error(`Could not import markets (${error.code})`);
}
for (let i = 0; i < rows.length; i += 300) {
  const batch = rows.slice(i, i + 300).map(({ state: _state, ...price }) => price);
  const { error } = await db.from('prices').upsert(batch, { onConflict: 'date,crop,mandi' });
  if (error) throw new Error(`Could not import prices (${error.code})`);
}
console.log({ markets: markets.length, prices: rows.length, rejected });
