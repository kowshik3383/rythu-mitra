import type { ConfigContext, ExpoConfig } from 'expo/config';
import { existsSync } from 'node:fs';

export default ({ config }: ConfigContext): ExpoConfig => {
  const googleServicesFile = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID || config.extra?.eas?.projectId;
  return {
    ...config,
    name: 'Rythu Mitra',
    slug: 'rythu-mitra',
    version: '0.1.0',
    scheme: 'rythumitra',
    platforms: ['android'],
    orientation: 'portrait',
    userInterfaceStyle: 'light',
    icon: './assets/icon.png',
    android: {
      ...config.android,
      package: 'com.kowshik3383.rythumitra',
      allowBackup: false,
      blockedPermissions: ['android.permission.RECORD_AUDIO'],
      ...(existsSync(googleServicesFile) ? { googleServicesFile } : {}),
      adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#173B27' },
    },
    extra: { ...config.extra, ...(projectId ? { eas: { projectId } } : {}) },
    plugins: [
      'expo-router',
      ['expo-notifications', { defaultChannel: 'mandi-alerts', color: '#206544', icon: './assets/notification-icon.png' }],
      ['expo-image-picker', { microphonePermission: false }],
      ['expo-audio', { recordAudioAndroid: false }],
    ],
  };
};
