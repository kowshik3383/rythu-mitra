import { StyleSheet, View } from 'react-native';
import { Card, Copy, Icon, IconButton, Note, Page, colors, row, type IconName } from '../../components/ui';
import { useApp } from '../../lib/app-state';
import { speak } from '../../lib/voice';

const icons: IconName[] = ['leaf-outline', 'notifications-outline', 'pricetag-outline', 'cloud-offline-outline', 'volume-high-outline'];

export default function Help() {
  const { t, preferences } = useApp();
  return <Page brand={t.brand} title={t.help}>
    {t.howCards.map((line, index) => <Card key={index}>
      <View style={styles.row}>
        <View style={styles.tile}><Icon name={icons[index]} size={29} /></View>
        <View style={styles.text}><Copy>{line}</Copy></View>
        <IconButton label={`${t.listen}. ${line}`} icon="volume-high" onPress={() => void speak(line, preferences.language, [`how-${index}`])} />
      </View>
    </Card>)}
    <Card><View style={styles.footer}><Icon name="information-circle-outline" size={21} /><View style={styles.text}><Note>{t.dataNote}</Note></View></View></Card>
  </Page>;
}
const styles = StyleSheet.create({
  row, tile: { width: 48, height: 48, borderRadius: 13, backgroundColor: colors.paleGold, justifyContent: 'center', alignItems: 'center' },
  text: { flex: 1 }, footer: { ...row, paddingHorizontal: 4 },
});
