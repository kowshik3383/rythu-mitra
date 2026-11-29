import { Stack, router, useRootNavigationState } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef } from 'react';
import { Welcome } from '../components/welcome';
import { AppProvider } from '../lib/app-state';

export default function RootLayout() {
  const navigationKey = useRootNavigationState()?.key;
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);
  useEffect(() => {
    const { request } = response?.notification ?? {};
    if (navigationKey && request && request.identifier !== handled.current && request.content.data?.screen === 'alerts') {
      handled.current = request.identifier;
      router.navigate('/alerts');
      void Notifications.clearLastNotificationResponseAsync();
    }
  }, [navigationKey, response]);
  return <AppProvider><StatusBar style="light" /><Stack screenOptions={{ headerShown: false }} /><Welcome /></AppProvider>;
}
