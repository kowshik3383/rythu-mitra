import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Copy, Icon, Label, Note, colors, row, type IconName } from './ui';

type Option<T> = { value: T; label: string; detail?: string };
export function Select<T extends string>({ label, value, options, placeholder, empty, cancel, onChange, glass, icon }: {
  label: string; value: T | null; options: Option<T>[]; placeholder: string; empty?: string; cancel: string; onChange: (value: T) => void; glass?: boolean; icon?: IconName;
}) {
  const [open, setOpen] = useState(false);
  const selected = options.find((option) => option.value === value);
  return <View style={styles.field}>
    <Text style={[styles.fieldLabel, glass && styles.light]}>{label}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={`${label}. ${selected?.label ?? placeholder}`} onPress={() => setOpen(true)} style={[styles.control, glass && styles.glass]}>
      {icon && <Icon name={icon} size={21} color={glass ? colors.paper : colors.green} />}
      <Text style={[styles.selection, glass && styles.light]}>{selected?.label ?? placeholder}</Text>
      <Icon name="chevron-down" size={18} color={glass ? colors.paper : colors.green} />
    </Pressable>
    <Modal visible={open} onRequestClose={() => setOpen(false)} animationType="slide">
      <SafeAreaView style={styles.sheet}>
        {open && <StatusBar style="dark" />}
        <Label>{label}</Label>
        <FlatList style={styles.list} data={options} keyExtractor={(option) => option.value}
          ListEmptyComponent={<Copy>{empty ?? placeholder}</Copy>}
          renderItem={({ item }) => <Pressable accessibilityRole="radio" accessibilityState={{ checked: item.value === value }}
            onPress={() => { onChange(item.value); setOpen(false); }} style={styles.option}>
            <View style={{ flex: 1 }}><Copy>{item.label}</Copy>{item.detail && <Note>{item.detail}</Note>}</View>
            {item.value === value && <Icon name="checkmark-circle" />}
          </Pressable>} />
        <Button label={cancel} kind="secondary" onPress={() => setOpen(false)} />
      </SafeAreaView>
    </Modal>
  </View>;
}
const styles = StyleSheet.create({
  field: { gap: 4 },
  control: { ...row, minHeight: 52, paddingHorizontal: 13, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.line, justifyContent: 'space-between' },
  fieldLabel: { fontSize: 14, color: colors.muted, paddingLeft: 3 },
  glass: { borderColor: 'rgba(255,255,255,0.66)', backgroundColor: 'rgba(16,36,22,0.64)', borderRadius: 28 },
  light: { color: colors.paper },
  selection: { flexGrow: 1, fontSize: 17, fontWeight: '600', color: colors.ink, flexShrink: 1 },
  sheet: { flex: 1, padding: 20, gap: 14, backgroundColor: colors.background },
  list: { flex: 1 },
  option: { ...row, minHeight: 56, paddingVertical: 10, borderBottomColor: colors.line, borderBottomWidth: 1 },
});
