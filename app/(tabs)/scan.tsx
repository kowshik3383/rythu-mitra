import { useCallback, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect } from 'expo-router';
import { CropChips } from '../../components/crop-chips';
import { farmPhotos } from '../../components/farm-photos';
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
  const [zoom, setZoom] = useState(1);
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
      setZoom(1);
      const uri = pick.assets[0].uri;
      const diagnosis = await classifyLeaf(uri, crop);
      setResult({ uri, diagnosis });
      if (focused.current) void readResult(diagnosis);
    } catch { setFailure('photo'); }
    finally { inFlight.current = false; setBusy(false); }
  }

  const diagnosis = result?.diagnosis;
  const resultCopy = diagnosis ? remedies[diagnosis.label][preferences.language] : null;
  const status = <>
    {busy && <Busy label={t.scanning} />}
    {failure && <Copy>{failure === 'camera' ? t.cameraDenied : t.scanFailed}</Copy>}
  </>;
  return <Page brand={t.brand} title={t.scan} immersive photo={result ? { uri: result.uri } : farmPhotos.field} zoom={zoom}
    headerAction={result && <View style={styles.zoom}>
      <IconButton icon="add" label={t.zoomIn} glass disabled={zoom >= 2.5} onPress={() => setZoom((value) => Math.min(2.5, value + 0.5))} />
      <IconButton icon="remove" label={t.zoomOut} glass disabled={zoom <= 1} onPress={() => setZoom((value) => Math.max(1, value - 0.5))} />
    </View>}>
    {result && <Card>
      <View style={row}>
        <Image source={farmPhotos[crop]} style={styles.crop} accessible={false} />
        <View style={{ flex: 1 }}><Label>{resultCopy?.name ?? t.notSure}</Label>
          {diagnosis && <Note>{t.confidence} · {Math.round(diagnosis.score * 100)}%</Note>}
        </View>
        <IconButton label={t.listen} icon="volume-high" accent onPress={() => void readResult(result.diagnosis)} />
      </View>
      <Image source={{ uri: result.uri }} style={styles.preview} resizeMode="cover" accessible={false} />
      {resultCopy ? <><Label>{t.nextSteps}</Label><Copy>{resultCopy.remedy}</Copy></> : <Copy>{t.photoTips}</Copy>}
      <Button label={t.retake} icon="camera-outline" onPress={() => void scan('camera')} disabled={busy} />
      {status}
    </Card>}
    <Card>
      <View style={row}><View style={styles.leaf}><Icon name="leaf-outline" size={30} /></View><View style={{ flex: 1 }}><Label>{t.scanTitle}</Label></View></View>
      <Copy>{t.scanPrompt}</Copy>
      <CropChips crop={crop} disabled={busy} onChange={(next) => {
        if (next === crop) return;
        setCrop(next); setResult(null); setZoom(1); void stopVoice().catch(console.warn);
      }} />
      <Button label={t.camera} icon="camera-outline" onPress={() => void scan('camera')} disabled={busy} />
      <Button label={t.gallery} icon="images-outline" kind="secondary" onPress={() => void scan('gallery')} disabled={busy} />
      {!result && status}
    </Card>
  </Page>;
}
const styles = StyleSheet.create({
  leaf: { width: 50, height: 50, borderRadius: 25, backgroundColor: colors.paleGold, justifyContent: 'center', alignItems: 'center' },
  crop: { width: 44, height: 44, borderRadius: 22 },
  preview: { width: '100%', height: 164, borderRadius: 19, backgroundColor: colors.soft },
  zoom: { gap: 8 },
});
