import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, Linking, Switch, View } from 'react-native';
import { MarketFields } from '../../components/market-fields';
import { Select } from '../../components/select';
import { Button, Card, Copy, Label, Note, Page, colors, row } from '../../components/ui';
import { useApp } from '../../lib/app-state';
import { speak } from '../../lib/voice';

export default function Settings() {
  const { preferences, t, update, clearCache, permission, syncFailed, allowNotifications } = useApp();
  const [cacheStatus, setCacheStatus] = useState<'cleared' | 'error' | null>(null);
  function toggleNotifications(enabled: boolean) {
    if (!enabled) { update({ notifications: false, prompted: true }); return; }
    if (permission === 'granted') { update({ notifications: true, prompted: true }); return; }
    if (permission === 'denied') { update({ notifications: true, prompted: true }); void Linking.openSettings(); return; }
    Alert.alert(t.permissionTitle, t.permissionBody, [
      { text: t.later, style: 'cancel' }, { text: t.allow, onPress: () => void allowNotifications() },
    ]);
  }
  return <Page brand={t.brand} title={t.settings}>
    <Card><Select label={t.language} value={preferences.language} options={[{ value: 'te', label: 'తెలుగు' }, { value: 'en', label: 'English' }]}
      placeholder={t.language} cancel={t.cancel} onChange={(language) => update({ language })} /></Card>
    <Card><Label>{t.defaults}</Label><MarketFields crop={preferences.crop} mandi={preferences.mandi}
      onChange={(crop, mandi) => update({ crop, mandi })} /></Card>
    <Card>
      <View style={[row, { minHeight: 48, justifyContent: 'space-between' }]}><View style={{ flex: 1 }}><Label>{t.notifications}</Label></View>
        <Switch style={{ minHeight: 48, minWidth: 48 }} accessibilityLabel={t.notifications} value={preferences.notifications && permission === 'granted'}
          onValueChange={toggleNotifications} trackColor={{ true: colors.green }} />
      </View>
      {preferences.prompted && permission === 'denied' && <>
        <Copy>{t.permissionOff}</Copy><Button label={t.openSettings} kind="secondary" onPress={() => void Linking.openSettings()} />
      </>}
      {syncFailed && <Note>{t.notificationSync}</Note>}
    </Card>
    <Card>
      <Button label={t.voiceTest} icon="volume-high" onPress={() => void speak(t.voiceSample, preferences.language, ['voice-test'])} />
      <Button label={t.clearCache} icon="trash-outline" kind="secondary" onPress={() => void clearCache().then(() => setCacheStatus('cleared'), () => setCacheStatus('error'))} />
      {cacheStatus && <Note>{cacheStatus === 'cleared' ? t.cacheCleared : t.unavailable}</Note>}
    </Card>
    <Note>{t.version} {Constants.expoConfig?.version ?? '0.2.0'}</Note>
  </Page>;
}
