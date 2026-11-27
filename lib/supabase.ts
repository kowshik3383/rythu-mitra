import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, processLock } from '@supabase/supabase-js';
import type { Crop, Market, Snapshot } from './types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const client = url && key ? createClient(url, key, {
  auth: { storage: AsyncStorage, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, lock: processLock },
  global: { fetch: (input, init) => {
    const controller = new AbortController();
    const abort = () => controller.abort();
    const timer = setTimeout(abort, 12000);
    const originalSignal = init?.signal;
    if (originalSignal?.aborted) abort();
    originalSignal?.addEventListener('abort', abort, { once: true });
    return fetch(input, { ...init, signal: controller.signal }).finally(() => {
      clearTimeout(timer);
      originalSignal?.removeEventListener('abort', abort);
    });
  } },
}) : null;

export { client as supabase };
let starting: ReturnType<typeof signIn> | null = null;

async function signIn() {
  if (!client) throw new Error('Supabase environment is missing');
  const { data, error } = await client.auth.getSession();
  if (error) throw error;
  if (data.session) return { db: client, id: data.session.user.id };
  const { data: signedIn, error: signInError } = await client.auth.signInAnonymously();
  if (signInError || !signedIn.user) throw signInError ?? new Error('Anonymous sign-in failed');
  return { db: client, id: signedIn.user.id };
}

export function session() {
  if (!starting) starting = signIn().finally(() => { starting = null; });
  return starting;
}

export async function listMarkets() {
  const { db } = await session();
  const markets: Market[] = [];
  for (let offset = 0; ; offset += 500) {
    const { data, error } = await db.from('markets').select('crop,mandi,district,state')
      .order('crop').order('mandi').range(offset, offset + 499);
    if (error) throw error;
    markets.push(...data as Market[]);
    if (data.length < 500) return markets;
  }
}

export async function marketSnapshot(crop: Crop, mandi: string) {
  const { db } = await session();
  const { data, error } = await db.rpc('market_snapshot', { selected_crop: crop, selected_mandi: mandi });
  if (error) throw error;
  return data as Snapshot;
}
