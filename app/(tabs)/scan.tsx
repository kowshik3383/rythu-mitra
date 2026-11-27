import { useCallback, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { Select } from '../../components/select';
import { Busy, Button, Card, Copy, Icon, IconButton, Label, Note, Page, colors, row } from '../../components/ui';
import { useApp } from '../../lib/app-state';
import { classifyLeaf, type Diagnosis } from '../../lib/leaf-model';
import { remedies } from '../../lib/remedies';
import { numberClips, speak, stopVoice } from '../../lib/voice';
import { te } from '../../i18n/te';
import type { Crop } from '../../lib/types';

type Result = { uri: string; diagnosis: Diagnosis | null };
export default function Scan() {
  const { t, preferences } = useApp();
  const [crop, setCrop] = useState<Crop>(preferences.crop);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<'camera' | 'photo' | null>(null);
  const inFlight = useRef(false);
  const focused = useRef(false);
  useFocusEffect(useCallback(() => {
    focused.current = true;
    return () => { focused.current = false; void stopVoice().catch(console.warn); };
  }, []));

  function readResult(diagnosis: Diagnosis | null) {
    if (!diagnosis) return speak(`${te.notSure} ${te.photoTips}`, 'te', ['scan-unsure']);
    const { name, remedy } = remedies[diagnosis.label].te;
    const confidence = Math.round(diagnosis.score * 100);
    return speak(`${name}. ${remedy} ${te.confidence} ${confidence} శాతం.`, 'te',
      [`result-${diagnosis.label}`, 'model-confidence', ...numberClips(confidence), 'percent']);
  }

  async function scan(source: 'camera' | 'gallery') {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailure(null);
    try {
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1, exif: false };
      if (source === 'camera' && !(await ImagePicker.requestCameraPermissionsAsync()).granted) {
        setFailure('camera');
        return;
      }
      const pick = source === 'camera' ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (pick.canceled) return;
      setResult(null);
      const uri = pick.assets[0].uri;
      const diagnosis = await classifyLeaf(uri, crop);
      setResult({ uri, diagnosis });
      if (focused.current) void readResult(diagnosis);
    } catch { setFailure('photo'); }
    finally { inFlight.current = false; setBusy(false); }
  }

  const diagnosis = result?.diagnosis;
  const resultCopy = diagnosis ? remedies[diagnosis.label][preferences.language] : null;
  return <Page brand={t.brand} title={t.scan}>
    <Card>
      <View style={row}><View style={styles.leaf}><Icon name="leaf-outline" size={34} /></View><View style={{ flex: 1 }}><Label>{t.scanTitle}</Label></View></View>
      <Copy>{t.scanPrompt}</Copy>
      <Select label={t.selectCrop} value={crop} placeholder={t.selectCrop} cancel={t.cancel}
        options={[{ value: 'chilli', label: t.chilli }, { value: 'cotton', label: t.cotton }]}
        onChange={(next) => { if (!busy) { setCrop(next); setResult(null); void stopVoice().catch(console.warn); } }} />
      <Button label={t.camera} icon="camera-outline" onPress={() => void scan('camera')} disabled={busy} />
      <Button label={t.gallery} icon="images-outline" kind="secondary" onPress={() => void scan('gallery')} disabled={busy} />
      {busy && <Busy label={t.scanning} />}
      {failure && <Copy>{failure === 'camera' ? t.cameraDenied : t.scanFailed}</Copy>}
    </Card>
    {result && <Card>
      <Image source={{ uri: result.uri }} style={styles.preview} resizeMode="cover" accessible={false} />
      <View style={row}><View style={{ flex: 1 }}><Label>{resultCopy?.name ?? t.notSure}</Label></View>
        <IconButton label={t.listen} icon="volume-high" accent onPress={() => void readResult(result.diagnosis)} />
      </View>
      {resultCopy && diagnosis ? <><Note>{t.confidence} · {Math.round(diagnosis.score * 100)}%</Note>
        <Label>{t.nextSteps}</Label><Copy>{resultCopy.remedy}</Copy></> : <Copy>{t.photoTips}</Copy>}
      <Button label={t.retake} icon="camera-outline" kind="secondary" onPress={() => void scan('camera')} disabled={busy} />
    </Card>}
  </Page>;
}
const styles = StyleSheet.create({
  leaf: { width: 52, height: 52, borderRadius: 14, backgroundColor: colors.soft, justifyContent: 'center', alignItems: 'center' },
  preview: { width: '100%', height: 180, borderRadius: 12, backgroundColor: colors.soft },
});
