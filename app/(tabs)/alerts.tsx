import { useCallback, useState } from 'react';
import { Alert, Linking, StyleSheet, TextInput, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { MarketFields } from '../../components/market-fields';
import { Select } from '../../components/select';
import { Busy, Button, Card, Copy, IconButton, Label, Note, Page, colors, row } from '../../components/ui';
import { te } from '../../i18n/te';
import { useApp } from '../../lib/app-state';
import { formatNumber, prettyTime } from '../../lib/dates';
import { session } from '../../lib/supabase';
import { marketLabel, type AlertEvent, type Crop, type Direction, type Rule, type RuleType } from '../../lib/types';
import { numberClips, speak } from '../../lib/voice';

function amountFromInput(input: string) {
  const value = input.trim().replace(/[౦-౯]/g, (digit) => String(digit.charCodeAt(0) - 0x0c66));
  return /^\d{1,8}(\.\d{1,2})?$/.test(value) ? Number(value) : 0;
}

export default function Alerts() {
  const { t, preferences, locale, permission, update, allowNotifications, syncFailed, refreshMarkets } = useApp();
  const [rules, setRules] = useState<Rule[]>([]);
  const [events, setEvents] = useState<AlertEvent[]>([]);
  const [form, setForm] = useState(false);
  const [crop, setCrop] = useState<Crop>(preferences.crop);
  const [mandi, setMandi] = useState<string | null>(preferences.mandi);
  const [kind, setKind] = useState<RuleType>('target');
  const [direction, setDirection] = useState<Direction>('above');
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [invalid, setInvalid] = useState(false);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    setLoading(true);
    try {
      const { db } = await session();
      const [ruleRows, eventRows] = await Promise.all([
        db.from('alert_rules').select('id,crop,mandi,type,direction,threshold,active,last_fired_at').order('created_at', { ascending: false }).limit(100),
        db.from('alert_events').select('id,crop,mandi,kind,amount,sent_at,message,status').order('sent_at', { ascending: false }).limit(100),
      ]);
      if (ruleRows.error || eventRows.error) throw ruleRows.error ?? eventRows.error;
      setRules(ruleRows.data as Rule[]);
      setEvents(eventRows.data as AlertEvent[]);
    } catch { setFailed(true); }
    finally { setLoading(false); }
  }, []);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  function askPermission() {
    Alert.alert(t.permissionTitle, t.permissionBody, [
      { text: t.later, style: 'cancel', onPress: () => update({ prompted: true, notifications: false }) },
      { text: t.allow, onPress: () => void allowNotifications() },
    ], { cancelable: false });
  }

  async function save() {
    const threshold = amountFromInput(input);
    if (!mandi || threshold <= 0 || threshold > (kind === 'forecast' ? 100 : 10000000)) { setInvalid(true); return; }
    setSaving(true);
    try {
      const { db, id } = await session();
      const device = await db.rpc('register_device', { selected_locale: preferences.language, push_token: null, keep_existing_token: true });
      if (device.error) throw device.error;
      const { error } = await db.from('alert_rules').insert({ device_id: id, crop, mandi, type: kind, threshold, direction });
      if (error?.code === '23505') {
        Alert.alert(t.alertExists);
        setForm(false);
        await load();
        return;
      }
      if (error) throw error;
      setForm(false);
      if (!preferences.prompted) askPermission();
      await load();
    } catch { setFailed(true); }
    finally { setSaving(false); }
  }

  async function changeRule(rule: Rule, remove: boolean) {
    setSaving(true);
    try {
      const { db } = await session();
      const operation = remove ? db.from('alert_rules').delete() : db.from('alert_rules').update({ active: !rule.active });
      const { error } = await operation.eq('id', rule.id);
      if (error) throw error;
      await load();
    } catch { setFailed(true); }
    finally { setSaving(false); }
  }

  function description(rule: Pick<Rule, 'type' | 'direction' | 'threshold'>) {
    const amount = formatNumber(rule.threshold);
    return rule.type === 'target' ? `${rule.direction === 'above' ? t.above : t.below} ₹${amount}`
      : `${rule.direction === 'above' ? t.rise : t.fall} ${amount}%`;
  }

  return <Page brand={t.brand} title={t.alerts} refreshing={loading} onRefresh={() => { void refreshMarkets(); void load(); }}>
    {preferences.prompted && permission === 'denied' ? <Card>
      <Copy>{t.permissionOff}</Copy><Button label={t.openSettings} icon="settings-outline" kind="secondary" onPress={() => void Linking.openSettings()} />
    </Card> : !preferences.notifications && <Card><Copy>{t.notificationsOff}</Copy></Card>}
    {syncFailed && <Note>{t.notificationSync}</Note>}
    {failed && <Card><Copy>{t.unavailable}</Copy><Button label={t.retry} kind="secondary" onPress={() => void load()} /></Card>}
    {!form ? <Button label={t.addRule} icon="add-circle-outline" onPress={() => {
      setCrop(preferences.crop); setMandi(preferences.mandi); setInput(''); setInvalid(false); setForm(true); void refreshMarkets();
    }} /> : <Card>
      <Label>{t.addRule}</Label>
      <MarketFields crop={crop} mandi={mandi} onChange={(nextCrop, nextMandi) => { setCrop(nextCrop); setMandi(nextMandi); }} />
      <Select label={t.addRule} value={kind} options={[{ value: 'target', label: t.target }, { value: 'forecast', label: t.forecastRule }]}
        placeholder={t.target} cancel={t.cancel} onChange={setKind} />
      <Select label={kind === 'target' ? t.target : t.forecastRule} value={direction} options={[
        { value: 'above', label: kind === 'target' ? t.above : t.rise }, { value: 'below', label: kind === 'target' ? t.below : t.fall },
      ]} placeholder={t.above} cancel={t.cancel} onChange={setDirection} />
      {kind === 'forecast' && <Note>{t.forecastBasis}</Note>}
      <Note>{kind === 'target' ? t.targetValue : t.percentValue}</Note>
      <TextInput accessibilityLabel={kind === 'target' ? t.targetValue : t.percentValue} keyboardType="decimal-pad" maxLength={11}
        value={input} onChangeText={(value) => { setInput(value); setInvalid(false); }} style={styles.input} />
      {invalid && <Copy>{mandi ? t.invalidValue : t.chooseMandi}</Copy>}
      <Button label={t.save} icon="checkmark" onPress={() => void save()} disabled={saving} />
      <Button label={t.cancel} kind="secondary" onPress={() => setForm(false)} disabled={saving} />
    </Card>}
    <Label>{t.yourRules}</Label>
    {loading && !rules.length && <Busy label={t.loading} />}
    {!loading && !rules.length && <Card><Copy>{t.emptyRules}</Copy></Card>}
    {rules.map((rule) => <Card key={rule.id}>
      <Label>{t[rule.crop]} · {marketLabel(rule.mandi)}</Label><Copy>{description(rule)}</Copy><Note>{rule.active ? t.active : t.paused}</Note>
      <View style={styles.wrap}>
        <Button label={rule.active ? t.pause : t.resume} icon={rule.active ? 'pause' : 'play'} kind="secondary" disabled={saving} onPress={() => void changeRule(rule, false)} />
        <Button label={t.delete} icon="trash-outline" kind="danger" disabled={saving} onPress={() => Alert.alert(t.removeRule, t.removeRuleDetail, [
          { text: t.cancel, style: 'cancel' }, { text: t.delete, style: 'destructive', onPress: () => void changeRule(rule, true) },
        ])} />
      </View>
    </Card>)}
    <Label>{t.history}</Label>
    {!events.length && !loading && <Card><Copy>{t.emptyEvents}</Copy></Card>}
    {events.map((event) => {
      const change = event.kind !== 'target';
      const amount = formatNumber(event.amount);
      const action = event.kind === 'rise' ? t.alertRise : event.kind === 'fall' ? t.alertFall : t.alertHit;
      const text = `${t[event.crop]} ${change ? `${amount}%` : `₹${amount}`} ${action}`;
      return <Card key={event.id}><View style={row}>
        <View style={{ flex: 1 }}><Copy>{text}</Copy><Note>{marketLabel(event.mandi)} · {prettyTime(event.sent_at, locale)}</Note><Note>{t.statuses[event.status]}</Note></View>
        <IconButton label={`${t.listen}. ${text}`} icon="volume-high" onPress={() => void speak(`${te[event.crop]} ధర ${amount} ${change ? 'శాతం' : te.rupees} ${event.kind === 'rise' ? te.alertRise : event.kind === 'fall' ? te.alertFall : te.alertHit}`, 'te',
          [event.crop, ...numberClips(event.amount), change ? 'percent' : 'rupees', `alert-${event.kind}`])} />
      </View></Card>;
    })}
  </Page>;
}
const styles = StyleSheet.create({
  input: { minHeight: 52, paddingHorizontal: 12, borderColor: colors.line, borderWidth: 1, borderRadius: 12, fontSize: 20, color: colors.ink },
  wrap: { ...row, flexWrap: 'wrap' },
});
