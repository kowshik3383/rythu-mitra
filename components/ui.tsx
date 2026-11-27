import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export const colors = {
  background: '#F5F5EB', paper: '#FFFFFF', ink: '#142D20', muted: '#4C6256', line: '#DCE4D8',
  green: '#206544', forest: '#173B27', soft: '#E9F1E5', gold: '#F4BF4F', paleGold: '#FFF1D1', danger: '#9C3224',
};
export type IconName = ComponentProps<typeof Ionicons>['name'];
export function Icon({ name, size = 24, color = colors.green }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} accessible={false} />;
}
export function Page({ brand, title, children, refreshing, onRefresh }: { brand: string; title: string; children: ReactNode; refreshing?: boolean; onRefresh?: () => void }) {
  return <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.page}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} tintColor={colors.green} colors={[colors.green]} /> : undefined}>
      <View style={styles.brand}><Icon name="leaf" size={19} /><Text style={styles.brandText}>{brand}</Text></View>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {children}
    </ScrollView>
  </SafeAreaView>;
}
export function Card({ children }: { children: ReactNode }) { return <View style={styles.card}>{children}</View>; }
export function Label({ children }: { children: ReactNode }) { return <Text style={styles.label}>{children}</Text>; }
export function Copy({ children }: { children: ReactNode }) { return <Text style={styles.copy}>{children}</Text>; }
export function Note({ children }: { children: ReactNode }) { return <Text style={styles.note}>{children}</Text>; }
export function Button({ label, icon, onPress, disabled, kind = 'primary' }: { label: string; icon?: IconName; onPress: () => void; disabled?: boolean; kind?: 'primary' | 'secondary' | 'danger' }) {
  const foreground = kind === 'primary' ? colors.paper : kind === 'danger' ? colors.danger : colors.forest;
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
    style={({ pressed }) => [styles.button, kind === 'primary' ? styles.primary : styles.secondary, (disabled || pressed) && styles.faded]}>
    {icon && <Icon name={icon} size={22} color={foreground} />}
    <Text style={[styles.buttonText, { color: foreground }]}>{label}</Text>
  </Pressable>;
}
export function IconButton({ label, icon, onPress, accent = false }: { label: string; icon: IconName; onPress: () => void; accent?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, accent && styles.accent, pressed && styles.faded]}>
    <Icon name={icon} size={25} color={colors.forest} />
  </Pressable>;
}
export function Busy({ label }: { label: string }) {
  return <View accessibilityLiveRegion="polite" style={styles.row}><ActivityIndicator color={colors.green} /><Copy>{label}</Copy></View>;
}
export const row = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  page: { width: '100%', maxWidth: 620, alignSelf: 'center', padding: 20, paddingBottom: 38, gap: 14 },
  brand: { ...row, alignSelf: 'flex-start', backgroundColor: colors.soft, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 5, gap: 6 },
  brandText: { color: colors.green, fontSize: 14, fontWeight: '700' },
  title: { color: colors.ink, fontSize: 34, fontWeight: '800', marginBottom: 5 },
  card: { backgroundColor: colors.paper, borderRadius: 18, padding: 16, gap: 11, borderColor: colors.line, borderWidth: 1 },
  label: { color: colors.ink, fontSize: 20, fontWeight: '700' },
  copy: { color: colors.ink, fontSize: 16, lineHeight: 25 },
  note: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  button: { ...row, minHeight: 52, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12 },
  primary: { backgroundColor: colors.green },
  secondary: { backgroundColor: colors.soft },
  buttonText: { fontSize: 16, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  iconButton: { minWidth: 48, minHeight: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.soft },
  accent: { backgroundColor: colors.gold },
  faded: { opacity: 0.62 },
  row,
});
