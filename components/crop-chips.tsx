import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useApp } from '../lib/app-state';
import type { Crop } from '../lib/types';
import { farmPhotos } from './farm-photos';
import { colors, row } from './ui';

const crops: Crop[] = ['chilli', 'cotton'];

export function CropChips({ crop, onChange, disabled = false }: { crop: Crop; onChange: (value: Crop) => void; disabled?: boolean }) {
  const { t } = useApp();
  return <View style={styles.chips} accessibilityLabel={t.selectCrop}>
    {crops.map((value) => {
      const selected = value === crop;
      return <Pressable key={value} onPress={() => onChange(value)} disabled={disabled} accessibilityRole="radio"
        accessibilityState={{ checked: selected, disabled }} style={({ pressed }) => [styles.chip, selected && styles.selected, (disabled || pressed) && styles.faded]}>
        <Image source={farmPhotos[value]} resizeMode="cover" style={styles.thumbnail} accessible={false} />
        <Text style={styles.label}>{t[value]}</Text>
      </Pressable>;
    })}
  </View>;
}

const styles = StyleSheet.create({
  chips: { ...row, flexWrap: 'wrap' },
  chip: { ...row, gap: 7, backgroundColor: colors.paper, borderRadius: 28, borderColor: colors.line, borderWidth: 1,
    minHeight: 48, paddingLeft: 4, paddingRight: 16, paddingVertical: 4 },
  selected: { backgroundColor: colors.gold, borderColor: colors.gold },
  thumbnail: { width: 34, height: 34, borderRadius: 17 },
  label: { color: colors.ink, fontSize: 16, fontWeight: '700', flexShrink: 1 },
  faded: { opacity: 0.66 },
});
