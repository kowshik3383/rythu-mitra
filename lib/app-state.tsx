import * as Notifications from 'expo-notifications';
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { languages, type Language } from '../i18n';
import { keys, readCache, writeCache, clearMarketCache } from './cache';
import { listMarkets, supabase } from './supabase';
import { channel, notificationPermission, requestNotificationAccess, syncDevice } from './notifications';
import { initVoice } from './voice';
import type { Crop, Market } from './types';

type Preferences = { language: Language; crop: Crop; mandi: string | null; notifications: boolean; prompted: boolean; welcomeSeen: boolean };
const defaults: Preferences = { language: 'te', crop: 'chilli', mandi: null, notifications: true, prompted: false, welcomeSeen: false };
type Permission = Awaited<ReturnType<typeof notificationPermission>>;
type State = {
  preferences: Preferences; t: typeof languages.te; locale: string; markets: Market[]; marketsLoading: boolean; marketsFailed: boolean;
  refreshMarkets: () => Promise<void>; update: (patch: Partial<Preferences>) => void; cacheVersion: number;
  clearCache: () => Promise<void>; permission: Permission; allowNotifications: () => Promise<void>; syncFailed: boolean;
};
const Context = createContext<State | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState(defaults);
  const preferencesRef = useRef(defaults);
  const [ready, setReady] = useState(false);
  const [markets, setMarkets] = useState<Market[]>([]);
  const [marketsLoading, setMarketsLoading] = useState(true);
  const [marketsFailed, setMarketsFailed] = useState(false);
  const [permission, setPermission] = useState<Permission>('undetermined' as Permission);
  const [syncFailed, setSyncFailed] = useState(false);
  const [cacheVersion, setCacheVersion] = useState(0);
  const cacheEpoch = useRef(0);
  const deviceQueue = useRef(Promise.resolve());
  const preferencesQueue = useRef(Promise.resolve());

  const update = useCallback((patch: Partial<Preferences>) => {
    const next = { ...preferencesRef.current, ...patch };
    preferencesRef.current = next;
    setPreferences(next);
    preferencesQueue.current = preferencesQueue.current.then(() => writeCache(keys.preferences, next)).catch(console.warn);
  }, []);

  const refreshMarkets = useCallback(async () => {
    const epoch = cacheEpoch.current;
    setMarketsLoading(true);
    try {
      const next = await listMarkets();
      if (epoch !== cacheEpoch.current) return;
      setMarkets(next);
      setMarketsFailed(false);
      await writeCache(keys.catalogue, next).catch(console.warn);
    } catch {
      if (epoch === cacheEpoch.current) setMarketsFailed(true);
    } finally {
      if (epoch === cacheEpoch.current) setMarketsLoading(false);
    }
  }, []);

  const refreshDevice = useCallback(() => {
    deviceQueue.current = deviceQueue.current.then(async () => {
      try {
        await channel();
        const status = await notificationPermission();
        setPermission(status);
        const desired = preferencesRef.current;
        await syncDevice(desired.language, desired.prompted && desired.notifications && status === 'granted');
        setSyncFailed(false);
      } catch {
        if (preferencesRef.current.prompted) setSyncFailed(true);
      }
    });
    return deviceQueue.current;
  }, []);

  const allowNotifications = useCallback(async () => {
    update({ prompted: true, notifications: true });
    try { setPermission(await requestNotificationAccess()); }
    catch { setSyncFailed(true); }
    await refreshDevice();
  }, [refreshDevice, update]);

  useEffect(() => {
    void initVoice();
    let mounted = true;
    Promise.all([readCache<Preferences>(keys.preferences), readCache<Market[]>(keys.catalogue)]).then(([stored, catalogue]) => {
      if (!mounted) return;
      preferencesRef.current = { ...defaults, ...stored, welcomeSeen: stored?.welcomeSeen ?? (stored !== null) };
      setPreferences(preferencesRef.current);
      setMarkets(catalogue ?? []);
      setReady(true);
      void refreshMarkets();
    });
    return () => { mounted = false; };
  }, [refreshMarkets]);

  useEffect(() => {
    if (!ready) return;
    void refreshDevice();
  }, [ready, preferences.language, preferences.notifications, preferences.prompted, refreshDevice]);

  useEffect(() => {
    if (!ready) return;
    if (AppState.currentState === 'active') supabase?.auth.startAutoRefresh();
    const watch = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        supabase?.auth.startAutoRefresh();
        void refreshMarkets();
        void refreshDevice();
      } else supabase?.auth.stopAutoRefresh();
    });
    const tokenWatch = Notifications.addPushTokenListener(() => { void refreshDevice(); });
    return () => { watch.remove(); tokenWatch.remove(); supabase?.auth.stopAutoRefresh(); };
  }, [ready, refreshDevice, refreshMarkets]);

  async function clearCache() {
    ++cacheEpoch.current;
    setMarkets([]);
    setMarketsLoading(false);
    setMarketsFailed(false);
    setCacheVersion((version) => version + 1);
    await clearMarketCache();
  }

  if (!ready) return null;
  return <Context.Provider value={{ preferences, t: languages[preferences.language], locale: preferences.language === 'te' ? 'te-IN' : 'en-IN', markets, marketsLoading, marketsFailed, refreshMarkets, update, cacheVersion, clearCache, permission, allowNotifications, syncFailed }}>
    {children}
  </Context.Provider>;
}
export function useApp() {
  const context = useContext(Context);
  if (!context) throw new Error('AppProvider is required');
  return context;
}
