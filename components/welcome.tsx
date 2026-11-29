import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useApp } from '../lib/app-state';
import { farmPhotos } from './farm-photos';
import { Icon, colors, row } from './ui';

export function Welcome() {
  const { preferences, t, update } = useApp();
  if (preferences.welcomeSeen) return null;

  function enter() { update({ welcomeSeen: true }); }

  return <Modal visible animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={enter}>
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Image source={farmPhotos.welcome} style={styles.background} resizeMode="cover" accessible={false} />
      <LinearGradient colors={['#F8F7F2', 'rgba(248,247,242,0.98)', 'rgba(248,247,242,0)', 'rgba(8,29,15,0.54)']}
        locations={[0, 0.24, 0.59, 1]} style={StyleSheet.absoluteFillObject} pointerEvents="none" />
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <View style={styles.brand}><Icon name="leaf-outline" size={21} /><Text style={styles.brandText}>{t.brand}</Text></View>
          <Text accessibilityRole="header" style={styles.title}>{t.welcomeTitle}</Text>
          <View style={styles.headlineRow}>
            <Image source={farmPhotos.field} style={styles.imageChip} accessible={false} />
            <Text style={styles.accent}>{t.welcomeAccent}</Text>
          </View>
          <Text style={styles.description}>{t.welcomeBody}</Text>
          <View style={styles.space} />
          <Pressable onPress={enter} accessibilityRole="button" accessibilityLabel={t.getStarted}
            style={({ pressed }) => [styles.start, pressed && styles.pressed]}>
            <View style={styles.arrow}><Icon name="arrow-forward" color={colors.green} size={25} /></View>
            <Text style={styles.startText}>{t.getStarted}</Text>
            <Icon name="chevron-forward" size={22} color={colors.gold} />
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  </Modal>;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8F7F2' },
  background: { position: 'absolute', bottom: 0, width: '100%', height: '94%' },
  safe: { flex: 1 },
  content: { flexGrow: 1, alignSelf: 'center', width: '100%', maxWidth: 620, paddingHorizontal: 22, paddingTop: 20, paddingBottom: 22 },
  brand: { ...row, alignSelf: 'flex-start', marginBottom: 17 },
  brandText: { color: colors.green, fontWeight: '800', fontSize: 19 },
  title: { color: colors.ink, fontSize: 35, fontWeight: '800' },
  headlineRow: { ...row, marginTop: 1 },
  imageChip: { width: 61, height: 29, borderRadius: 15 },
  accent: { color: colors.green, fontSize: 32, fontWeight: '800', flex: 1 },
  description: { maxWidth: 320, color: '#233B2C', fontSize: 16, lineHeight: 25, marginTop: 10 },
  space: { flexGrow: 1, minHeight: 170 },
  start: { ...row, width: '100%', minHeight: 65, borderRadius: 34, padding: 5, paddingRight: 16,
    borderWidth: 1, borderColor: 'rgba(255,255,255,0.42)', backgroundColor: 'rgba(16,43,25,0.75)' },
  arrow: { height: 52, width: 52, borderRadius: 26, backgroundColor: colors.paper, alignItems: 'center', justifyContent: 'center' },
  startText: { color: colors.paper, fontSize: 18, fontWeight: '700', textAlign: 'center', flex: 1 },
  pressed: { opacity: 0.74 },
});
