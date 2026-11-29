import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { farmPhotos } from './farm-photos';

export const colors = {
  background: '#F5F4EF', paper: '#FFFFFF', ink: '#102217', muted: '#4C5E51', line: '#E2E6DC',
  green: '#17613B', forest: '#0E2818', soft: '#EDF1E7', gold: '#FF970F', paleGold: '#FFEDD0', danger: '#9C3224',
};
export type IconName = ComponentProps<typeof Ionicons>['name'];
export const row = { flexDirection: 'row', alignItems: 'center', gap: 10 } as const;

export function Icon({ name, size = 24, color = colors.green }: { name: IconName; size?: number; color?: string }) {
  return <Ionicons name={name} size={size} color={color} accessible={false} />;
}

type PageProps = {
  brand: string;
  title: string;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  photo?: ImageSourcePropType;
  header?: ReactNode;
  immersive?: boolean;
  zoom?: number;
  headerAction?: ReactNode;
};

export function Page({ brand, title, children, refreshing, onRefresh, photo = farmPhotos.sunset, header, immersive, zoom = 1, headerAction }: PageProps) {
  const { top } = useSafeAreaInsets();
  return <SafeAreaView edges={['left', 'right']} style={[styles.screen, immersive && styles.immersive]}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scroll}
      refreshControl={onRefresh ? <RefreshControl refreshing={!!refreshing} onRefresh={onRefresh} progressViewOffset={top} tintColor={colors.green} colors={[colors.green]} /> : undefined}>
      <View style={[styles.banner, immersive && styles.immersiveBanner]}>
        <View style={styles.art}>
          <Image source={photo} style={[styles.photo, { transform: [{ scale: zoom }] }]} resizeMode="cover" accessible={false} />
          <LinearGradient colors={['rgba(5,18,9,0.84)', immersive ? 'rgba(7,26,12,0.15)' : 'rgba(7,26,12,0.43)', 'rgba(7,25,12,0.80)']}
            locations={[0, 0.49, 1]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        </View>
        <View style={[styles.bannerContent, { paddingTop: top + 16 }, immersive && styles.immersiveContent]}>
          <View style={styles.headerRow}>
            <View style={styles.heading}>
              <View style={styles.brand}><Icon name="leaf" size={17} color={colors.gold} /><Text style={styles.brandText}>{brand}</Text></View>
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            </View>
            {headerAction}
          </View>
          {header}
        </View>
      </View>
      <View style={[styles.page, immersive && styles.floatingPage]}>{children}</View>
    </ScrollView>
  </SafeAreaView>;
}

export function Card({ children }: { children: ReactNode }) { return <View style={styles.card}>{children}</View>; }
export function Label({ children }: { children: ReactNode }) { return <Text style={styles.label}>{children}</Text>; }
export function Copy({ children }: { children: ReactNode }) { return <Text style={styles.copy}>{children}</Text>; }
export function Note({ children }: { children: ReactNode }) { return <Text style={styles.note}>{children}</Text>; }

export function Button({ label, icon, onPress, disabled, kind = 'primary' }: { label: string; icon?: IconName; onPress: () => void; disabled?: boolean; kind?: 'primary' | 'secondary' | 'danger' }) {
  const foreground = kind === 'danger' ? colors.danger : colors.forest;
  return <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled }} onPress={onPress}
    style={({ pressed }) => [styles.button, kind === 'primary' ? styles.primary : styles.secondary, (disabled || pressed) && styles.faded]}>
    {icon && <Icon name={icon} size={22} color={foreground} />}
    <Text style={[styles.buttonText, { color: foreground }]}>{label}</Text>
  </Pressable>;
}

export function IconButton({ label, icon, onPress, accent = false, glass = false, disabled = false }: { label: string; icon: IconName; onPress: () => void; accent?: boolean; glass?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.iconButton, accent && styles.accent, glass && styles.glass, (disabled || pressed) && styles.faded]}>
    <Icon name={icon} size={24} color={glass ? colors.paper : colors.forest} />
  </Pressable>;
}

export function Busy({ label }: { label: string }) {
  return <View accessibilityLiveRegion="polite" style={row}><ActivityIndicator color={colors.green} /><Copy>{label}</Copy></View>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  immersive: { backgroundColor: colors.forest },
  scroll: { flexGrow: 1 },
  banner: { backgroundColor: colors.forest, borderBottomLeftRadius: 32, borderBottomRightRadius: 32, overflow: 'hidden' },
  immersiveBanner: { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
  art: { ...StyleSheet.absoluteFillObject, overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  bannerContent: { width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 36, gap: 15 },
  immersiveContent: { minHeight: 320, paddingBottom: 52 },
  headerRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  heading: { flex: 1, alignItems: 'flex-start', gap: 8 },
  brand: { ...row, gap: 6, paddingHorizontal: 10, paddingVertical: 6, backgroundColor: 'rgba(12,35,20,0.58)', borderRadius: 24 },
  brandText: { color: colors.paper, fontSize: 13, fontWeight: '700', flexShrink: 1 },
  title: { color: colors.paper, fontSize: 34, fontWeight: '800' },
  page: { width: '100%', maxWidth: 620, alignSelf: 'center', marginTop: -19, paddingHorizontal: 16, paddingBottom: 32, gap: 14 },
  floatingPage: { marginTop: -36 },
  card: { backgroundColor: colors.paper, borderRadius: 25, padding: 16, gap: 11, borderColor: colors.line, borderWidth: 1 },
  label: { color: colors.ink, fontSize: 20, fontWeight: '700' },
  copy: { color: colors.ink, fontSize: 16, lineHeight: 26 },
  note: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  button: { ...row, minHeight: 52, justifyContent: 'center', paddingHorizontal: 14, paddingVertical: 9, borderRadius: 26 },
  primary: { backgroundColor: colors.gold },
  secondary: { backgroundColor: colors.soft },
  buttonText: { fontSize: 16, fontWeight: '700', flexShrink: 1, textAlign: 'center' },
  iconButton: { minWidth: 48, minHeight: 48, borderRadius: 24, justifyContent: 'center', alignItems: 'center', backgroundColor: colors.soft },
  accent: { backgroundColor: colors.gold },
  glass: { backgroundColor: 'rgba(8,30,15,0.72)', borderColor: 'rgba(255,255,255,0.40)', borderWidth: 1 },
  faded: { opacity: 0.62 },
});
