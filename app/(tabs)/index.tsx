import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Chart } from '../../components/chart';
import { MarketFields } from '../../components/market-fields';
import { Busy, Button, Card, Copy, IconButton, Label, Note, Page, colors, row } from '../../components/ui';
import { te } from '../../i18n/te';
import { useApp } from '../../lib/app-state';
import { keys, readCache, writeCache } from '../../lib/cache';
import { dayOffset, formatNumber, indiaDay, prettyDay, prettyTime } from '../../lib/dates';
import { marketSnapshot } from '../../lib/supabase';
import { speak, numberClips } from '../../lib/voice';
import type { CachedSnapshot, Crop } from '../../lib/types';

export default function Prices() {
  const { t, preferences, locale, markets, refreshMarkets, marketsFailed, cacheVersion } = useApp();
  const [selection, setSelection] = useState<{ crop: Crop; mandi: string | null } | null>(null);
  const crop = selection?.crop ?? preferences.crop;
  const mandi = (selection ? selection.mandi : preferences.mandi) ?? markets.find((market) => market.crop === crop)?.mandi ?? null;
  const [result, setResult] = useState<{ key: string; snapshot: CachedSnapshot } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef(0);
  const key = mandi ? keys.snapshot(crop, mandi) : '';
  const snapshot = result?.key === key ? result.snapshot : null;
  const current = snapshot?.latest;
  const today = indiaDay();

  const refresh = useCallback(async () => {
    if (!mandi) return;
    const run = ++request.current;
    setBusy(true);
    setFailed(false);
    const cached = await readCache<CachedSnapshot>(key);
    if (request.current !== run) return;
    if (cached) setResult({ key, snapshot: cached });
    try {
      const data = await marketSnapshot(crop, mandi);
      if (request.current !== run) return;
      const latest = { ...data, updatedAt: new Date().toISOString() };
      setResult({ key, snapshot: latest });
      await writeCache(key, latest).catch(console.warn);
    } catch {
      if (request.current === run) setFailed(true);
    } finally {
      if (request.current === run) setBusy(false);
    }
  }, [crop, key, mandi]);

  useEffect(() => {
    ++request.current;
    setResult(null);
    setBusy(false);
    setFailed(false);
  }, [cacheVersion, key]);
  useFocusEffect(useCallback(() => { void refresh(); return () => { ++request.current; }; }, [refresh]));

  function refreshAll() { void refreshMarkets(); void refresh(); }
  return <Page brand={t.brand} title={t.prices} refreshing={busy} onRefresh={refreshAll}>
    <Card><MarketFields crop={crop} mandi={mandi} onChange={(nextCrop, nextMandi) => setSelection({ crop: nextCrop, mandi: nextMandi })} /></Card>
    {(failed || marketsFailed) && <Card>
      <Copy>{snapshot ? t.offline : t.unavailable}</Copy>
      <Button label={t.retry} kind="secondary" icon="refresh" onPress={refreshAll} />
    </Card>}
    {busy && !snapshot && <Busy label={t.loading} />}
    {current ? <View style={styles.hero}>
      <Text style={styles.heroLabel}>{current.date === today ? t.todayPrice : t.previousPrice}</Text>
      <View style={row}>
        <Text style={styles.price}>₹{formatNumber(current.modal)}</Text>
        <IconButton icon="volume-high" accent label={t.listen} onPress={() => {
          void speak(`${te[crop]} ${te.unit} ${formatNumber(current.modal)} ${te.rupees}`, 'te', [crop, 'per-quintal', ...numberClips(current.modal), 'rupees']);
        }} />
      </View>
      <Text style={styles.heroLabel}>{t.unit} · {prettyDay(current.date, locale)}</Text>
    </View> : !busy && <Card><Copy>{mandi ? t.noPrices : t.noMarkets}</Copy></Card>}
    {snapshot && <>
      <Note>{t.lastUpdated} · {prettyTime(snapshot.updatedAt, locale)}</Note>
      <Card>
        <Label>{t.priceHistory}</Label>
        {snapshot.prices.length ? <Chart points={snapshot.prices.map((price) => ({ date: price.date, value: price.modal }))}
          start={dayOffset(indiaDay(new Date(snapshot.updatedAt)), -29)} end={indiaDay(new Date(snapshot.updatedAt))} locale={locale} label={t.priceHistory} /> : <Note>{t.noHistory}</Note>}
      </Card>
      <Card>
        <Label>{t.forecast}</Label><Copy>{t.estimate}</Copy>
        {snapshot.forecasts.length ? <>
          <Chart points={snapshot.forecasts.map((point) => ({ date: point.target_date, value: point.yhat, low: point.lo, high: point.hi }))}
            start={snapshot.forecasts[0].target_date} end={snapshot.forecasts.at(-1)!.target_date} locale={locale} label={t.range} />
          <Note>{t.pastBand} · ₹ / {t.unit}</Note>
          {snapshot.forecasts.map((point) => <View key={point.target_date} style={styles.forecastRow}>
            <View style={{ flex: 1 }}><Copy>{prettyDay(point.target_date, locale)} · ₹{formatNumber(point.yhat)}</Copy>
              <Note>{t.range} ₹{formatNumber(point.lo)}–₹{formatNumber(point.hi)}</Note></View>
            <IconButton icon="volume-high" label={`${t.listen}. ${prettyDay(point.target_date, locale)}`} onPress={() => void speak(
              `${te.forecast}. ${formatNumber(point.yhat)} ${te.rupees}. ${te.range} ${formatNumber(point.lo)} – ${formatNumber(point.hi)} ${te.rupees}.`, 'te',
              ['forecast', ...numberClips(point.yhat), 'rupees', 'range', ...numberClips(point.lo), 'to', ...numberClips(point.hi), 'rupees'],
            )} />
          </View>)}
        </> : <Note>{t.noForecast}</Note>}
      </Card>
    </>}
  </Page>;
}
const styles = StyleSheet.create({
  hero: { backgroundColor: colors.forest, borderRadius: 20, padding: 19, gap: 7 },
  heroLabel: { color: '#E2F0DC', fontSize: 16, fontWeight: '600' },
  price: { color: colors.paper, fontSize: 38, fontWeight: '800', flex: 1 },
  forecastRow: { ...row, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line },
});
