import { Tabs } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName, colors } from '../../components/ui';
import { useApp } from '../../lib/app-state';

const tabs = [
  { name: 'index', key: 'prices', icon: 'bar-chart-outline' },
  { name: 'alerts', key: 'alerts', icon: 'notifications-outline' },
  { name: 'help', key: 'help', icon: 'help-circle-outline' },
  { name: 'scan', key: 'scan', icon: 'scan-outline' },
  { name: 'settings', key: 'settings', icon: 'settings-outline' },
] as const satisfies readonly { name: string; key: 'prices' | 'alerts' | 'help' | 'scan' | 'settings'; icon: IconName }[];

export default function TabsLayout() {
  const { t } = useApp();
  const insets = useSafeAreaInsets();
  return <Tabs screenOptions={{ headerShown: false }} tabBar={({ state, navigation }) => <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, 8), paddingLeft: insets.left, paddingRight: insets.right }]}>
    {tabs.map((tab) => {
      const route = state.routes.find((item) => item.name === tab.name);
      if (!route) return null;
      const focused = state.routes[state.index]?.key === route.key;
      const center = tab.name === 'help';
      return <Pressable key={tab.name} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={t[tab.key]}
        onPress={() => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
        }}
        onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
        style={[styles.tab, center && styles.centerTab]}>
        <View style={[styles.icon, focused && styles.selected, center && styles.center, center && focused && styles.centerSelected]}>
          <Icon name={tab.icon} size={center ? 31 : 23} color={focused || center ? colors.forest : colors.muted} />
        </View>
        <Text style={[styles.caption, (focused || center) && styles.emphasised]}>{t[tab.key]}</Text>
      </Pressable>;
    })}
  </View>}>
    {tabs.map((tab) => <Tabs.Screen key={tab.name} name={tab.name} options={{ title: t[tab.key] }} />)}
  </Tabs>;
}
const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'flex-start', paddingTop: 7, backgroundColor: colors.paper, borderTopWidth: 1, borderTopColor: colors.line },
  tab: { flex: 1, minWidth: 48, minHeight: 58, alignItems: 'center', justifyContent: 'flex-start', paddingHorizontal: 2, paddingBottom: 3 },
  centerTab: { flex: 1.24, marginTop: -21 },
  icon: { width: 48, height: 31, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: colors.soft },
  center: { height: 55, width: 55, borderRadius: 28, backgroundColor: colors.gold, borderColor: colors.paper, borderWidth: 3, elevation: 3 },
  centerSelected: { borderColor: colors.forest },
  caption: { fontSize: 11.5, lineHeight: 15, textAlign: 'center', color: colors.muted, marginTop: 1 },
  emphasised: { color: colors.forest, fontWeight: '800' },
});
