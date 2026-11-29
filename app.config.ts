import type { ConfigContext, ExpoConfig } from 'expo/config';
import { existsSync } from 'node:fs';

export default ({ config }: ConfigContext): ExpoConfig => {
  const offlinePreview = process.env.RYTHU_OFFLINE_PREVIEW === '1';
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || config.extra?.eas?.projectId;
  return {
    ...config,
    name: offlinePreview ? 'Rythu Mitra Preview' : 'Rythu Mitra',
    slug: 'rythu-mitra',
    version: '0.2.0',
    scheme: offlinePreview ? 'rythumitrapreview' : 'rythumitra',
    platforms: ['android'],
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    icon: './assets/icon.png',
    android: {
      ...config.android,
      package: offlinePreview ? 'com.kowshik3383.rythumitra.preview' : 'com.kowshik3383.rythumitra',
      ...(offlinePreview ? { versionCode: 2 } : {}),
      allowBackup: false,
      blockedPermissions: ['android.permission.RECORD_AUDIO'],
      ...(!offlinePreview && existsSync(googleServicesFile) ? { googleServicesFile } : {}),
      adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#173B27' },
    },
    extra: { ...config.extra, ...(!offlinePreview && projectId ? { eas: { projectId } } : {}) },
    plugins: [
      'expo-router',
      ['expo-notifications', { defaultChannel: 'mandi-alerts', color: '#206544', icon: './assets/notification-icon.png' }],
      ['expo-image-picker', { microphonePermission: false }],
      ['expo-audio', { recordAudioAndroid: false }],
    ],
  };
};
