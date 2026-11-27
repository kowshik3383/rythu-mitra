import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { session } from './supabase';
import type { Language } from '../i18n';

export const channelId = 'mandi-alerts';
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function channel() {
  await Notifications.setNotificationChannelAsync(channelId, {
    name: 'మండి ధర అలర్ట్‌లు · Mandi price alerts', importance: Notifications.AndroidImportance.HIGH,
  });
}

export async function notificationPermission() {
  const permission = await Notifications.getPermissionsAsync();
  if (!permission.granted) return permission.status;
  const settings = await Notifications.getNotificationChannelAsync(channelId);
  return settings?.importance === Notifications.AndroidImportance.NONE ? 'denied' : 'granted';
}

export async function requestNotificationAccess() {
  await channel();
  await Notifications.requestPermissionsAsync();
  return notificationPermission();
}

export async function syncDevice(language: Language, enabled: boolean) {
  const { db } = await session();
  let token: string | null = null;
  const { error } = await db.rpc('register_device', { selected_locale: language, push_token: null, keep_existing_token: enabled });
  if (error) throw error;
  if (!enabled) return;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) throw new Error('EAS project ID is missing');
  token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  const { error: tokenError } = await db.rpc('register_device', { selected_locale: language, push_token: token, keep_existing_token: false });
  if (tokenError) throw tokenError;
}
