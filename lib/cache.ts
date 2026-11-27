import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CachedSnapshot, Crop, Market } from './types';

const prefix = 'rm:markets:v1:';
export const keys = {
  preferences: 'rm:preferences:v1',
  catalogue: `${prefix}catalogue`,
  snapshot: (crop: Crop, mandi: string) => `${prefix}${crop}:${mandi}`,
};

export async function readCache<T>(key: string): Promise<T | null> {
  try {
    const value = await AsyncStorage.getItem(key);
    return value === null ? null : JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export async function writeCache<T>(key: string, value: T) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function clearMarketCache() {
  const keysToRemove = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(prefix));
  if (keysToRemove.length) await AsyncStorage.multiRemove(keysToRemove);
}

export type CachedMarkets = Market[];
export type MarketCache = CachedSnapshot;
