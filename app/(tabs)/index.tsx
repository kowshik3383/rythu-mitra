import { useCallback, useRef, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { AppState, Image, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { Chart } from '../../components/chart';
import { MandiField } from '../../components/market-fields';
import { CropChips } from '../../components/crop-chips';
import { farmPhotos } from '../../components/farm-photos';
import { Button, Card, Copy, Icon, IconButton, Label, Note, Page, colors, row } from '../../components/ui';
import { te } from '../../i18n/te';
import { useApp } from '../../lib/app-state';
import { keys, readCache, writeCache } from '../../lib/cache';
import { dayOffset, formatNumber, indiaDay, prettyDay, prettyTime } from '../../lib/dates';
import { loadMarketPrice, priceQuote } from '../../lib/market-price';
import { marketSnapshot } from '../../lib/supabase';
import { speak, numberClips } from '../../lib/voice';
import type { CachedSnapshot, Crop } from '../../lib/types';

export default function Prices() {
  const { t, preferences, locale, markets, refreshMarkets, marketsLoading, marketsFailed, cacheVersion } = useApp();
  const [selection, setSelection] = useState<{ crop: Crop; mandi: string | null } | null>(null);
  const crop = selection?.crop ?? preferences.crop;
  const mandi = (selection ? selection.mandi : preferences.mandi) ?? markets.find((market) => market.crop === crop)?.mandi ?? null;
  const [result, setResult] = useState<{
    scope: string; snapshot: CachedSnapshot | null; source: 'saved' | 'online'; busy: boolean; failed: boolean;
  } | null>(null);
  const request = useRef(0);
  const key = mandi ? keys.snapshot(crop, mandi) : '';
  const scope = `${cacheVersion}|${key}`;
  const load = result?.scope === scope ? result : null;
  const snapshot = load?.snapshot;
  const current = snapshot?.latest;
  const quote = current ? priceQuote(current.modal, te[crop], te.rupees, te.unit, crop) : null;
  const today = indiaDay();
  const busy = mandi ? load?.busy ?? true : marketsLoading;

  const refresh = useCallback(async () => {
    if (!mandi) return;
    const run = ++request.current;
    const pending = { scope, source: 'saved' as const, busy: true, failed: false };
    setResult((previous) => ({
      ...pending, snapshot: previous?.scope === scope ? previous.snapshot : null,
    }));
    await loadMarketPrice({
      read: () => readCache<CachedSnapshot>(key),
      fetch: () => marketSnapshot(crop, mandi),
      isCurrent: () => request.current === run,
      showSaved: (cached) => setResult((previous) => ({
        ...pending, snapshot: (previous?.scope === scope ? previous.snapshot : null) ?? cached,
      })),
      showOnline: (data) => setResult({ scope, snapshot: data, source: 'online', busy: false, failed: false }),
      showError: () => setResult((previous) => ({
        ...pending, snapshot: previous?.scope === scope ? previous.snapshot : null, busy: false, failed: true,
      })),
      save: (data) => writeCache(key, data),
    });
  }, [crop, key, mandi, scope]);

  useFocusEffect(useCallback(() => {
    void refresh();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void refresh();
    });
    return () => {
      subscription.remove();
      ++request.current;
    };
  }, [refresh]));

  function refreshAll() { void refreshMarkets(); void refresh(); }

  const header = <>
    <MandiField crop={crop} mandi={mandi} glass onChange={(nextMandi) => setSelection({ crop, mandi: nextMandi })} />
    <View style={styles.priceGlass}>
      <Image style={styles.fillImage} source={farmPhotos.sunset} resizeMode="cover" blurRadius={14} accessible={false} />
      <LinearGradient colors={['rgba(18,34,19,0.61)', 'rgba(10,28,15,0.92)']} style={StyleSheet.absoluteFill} />
      {current && quote ? <>
        <Text style={styles.heroLabel}>{current.date === today ? t.todayPrice : t.previousPrice}</Text>
        <View style={row}>
          <Text style={styles.price}>₹{quote.amount}</Text>
          <IconButton icon="volume-high" accent label={t.listen} onPress={() => {
            void speak(quote.speech, 'te', quote.clips);
          }} />
        </View>
        <Text style={styles.heroLabel}>{t.unit} · {t.reportedOn} {prettyDay(current.date, locale, true)}</Text>
      </> : <View style={row}>
        <View style={styles.priceIcon}><Icon name="pricetag-outline" color={colors.forest} /></View>
        <Text style={styles.emptyPrice} accessibilityLiveRegion="polite">{busy ? t.loading : load?.failed || (!mandi && marketsFailed) ? t.priceUnavailable : mandi ? t.noPrices : t.noMarkets}</Text>
      </View>}
      {snapshot && <Text style={styles.heroLabel} accessibilityLiveRegion="polite">
        {load?.source === 'saved' ? t.savedPrices : t.pricesChecked} · {prettyTime(snapshot.updatedAt, locale)}
      </Text>}
    </View>
  </>;

  return <Page brand={t.brand} title={t.prices} refreshing={busy} onRefresh={refreshAll} header={header}
    headerAction={<Image source={farmPhotos[crop]} style={styles.cropAvatar} resizeMode="cover" accessible={false} />}>
    <CropChips crop={crop} onChange={(nextCrop) => setSelection({ crop: nextCrop, mandi: nextCrop === crop ? mandi : null })} />
    {(load?.failed || marketsFailed) && <Card>
      <Copy>{load?.failed && snapshot ? t.offline : t.unavailable}</Copy>
      <Button label={t.retry} kind="secondary" icon="refresh" onPress={refreshAll} />
    </Card>}
    {snapshot && <>
      <Card>
        <View style={styles.historyArt}>
          <Image source={farmPhotos.field} style={styles.fillImage} resizeMode="cover" accessible={false} />
          <LinearGradient colors={['rgba(8,27,14,0.08)', 'rgba(8,27,14,0.88)']} style={StyleSheet.absoluteFill} />
          <Text accessibilityRole="header" style={styles.historyTitle}>{t.priceHistory}</Text>
        </View>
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
  fillImage: { ...StyleSheet.absoluteFillObject, width: '100%', height: '100%' },
  priceGlass: { backgroundColor: colors.forest, borderColor: 'rgba(255,255,255,0.58)', borderWidth: 1,
    borderRadius: 26, padding: 18, gap: 6, overflow: 'hidden', minHeight: 100, justifyContent: 'center' },
  heroLabel: { color: '#FAFBEF', fontSize: 15, fontWeight: '600' },
  price: { color: colors.paper, fontSize: 41, fontWeight: '800', flex: 1 },
  emptyPrice: { flex: 1, color: colors.paper, fontSize: 16, lineHeight: 26, fontWeight: '600' },
  priceIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center' },
  cropAvatar: { width: 49, height: 49, marginTop: 3, borderRadius: 25, borderWidth: 2, borderColor: colors.paper },
  historyArt: { minHeight: 104, borderRadius: 19, overflow: 'hidden', justifyContent: 'flex-end', padding: 14, backgroundColor: colors.forest },
  historyTitle: { color: colors.paper, fontSize: 20, fontWeight: '700' },
  forecastRow: { ...row, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.line },
});
