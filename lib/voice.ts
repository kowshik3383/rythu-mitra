import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { voiceClips } from '../assets/voice';
import type { Language } from '../i18n';
export { numberClips } from './number-clips';

let teluguVoice: string | undefined;
let voices: Promise<void> | undefined;
let playback = 0;
let active: { player: AudioPlayer; finish: () => void } | null = null;

export function initVoice() {
  if (voices) return voices;
  voices = Speech.getAvailableVoicesAsync().then((available) => {
    const telugu = available.filter((voice) => /^te(?:[-_]|$)/i.test(voice.language));
    teluguVoice = (telugu.find((voice) => /^te[-_]in$/i.test(voice.language)) ?? telugu[0])?.identifier;
  }).catch(() => { voices = undefined; });
  return voices;
}

function playClip(asset: number) {
  return new Promise<void>((resolve) => {
    const player = createAudioPlayer(asset, { updateInterval: 75 });
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      listener.remove();
      player.remove();
      if (active?.player === player) active = null;
      resolve();
    };
    const listener = player.addListener('playbackStatusUpdate', (status) => { if (status.didJustFinish) finish(); });
    const timeout = setTimeout(finish, 30_000);
    active = { player, finish };
    try { player.play(); }
    catch { finish(); }
  });
}

async function fallback(clips: string[], id: number) {
  for (const clip of clips) {
    if (id !== playback) break;
    if (voiceClips[clip] !== undefined) await playClip(voiceClips[clip]);
  }
}

export async function stopVoice() {
  ++playback;
  active?.finish();
  await Speech.stop();
}

export async function speak(text: string, language: Language, clips: string[] = []) {
  const id = ++playback;
  active?.finish();
  try {
    await Speech.stop();
    await initVoice();
    if (id !== playback) return;
    if (language === 'te' && !teluguVoice) { await fallback(clips, id); return; }
    Speech.speak(text, { language: language === 'te' ? 'te-IN' : 'en-IN', voice: language === 'te' ? teluguVoice : undefined, rate: 0.89,
      onError: () => { if (language === 'te') void fallback(clips, id).catch(console.warn); } });
  } catch {
    if (language === 'te') await fallback(clips, id).catch(console.warn);
  }
}
