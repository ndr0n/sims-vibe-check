import { StyleSheet, View } from 'react-native';

import { levelColor } from '../features/needs/levelColor';
import { NEEDS, type NeedLevels } from '../features/needs/needs';
import { useTheme } from '../theme/useTheme';
import { Icon } from './Icon';
import { NEED_ICONS } from './needIcons';

const HEIGHT = 40;
const WIDTH = 14;

/**
 * All eight needs at a glance, for a friend's card: a row of small upright
 * meters, each over its icon. Plain views, because a long friends list draws
 * a lot of these and they change live.
 */
export function MiniBars({ levels }: { levels: NeedLevels }) {
  const theme = useTheme();
  return (
    <View style={styles.row}>
      {NEEDS.map((need) => {
        const level = levels[need.key];
        return (
          <View
            key={need.key}
            style={styles.cell}
            accessible
            accessibilityLabel={`${need.label} ${level} out of 100`}>
            <View style={[styles.track, { backgroundColor: theme.track }]}>
              <View
                style={[
                  styles.fill,
                  { height: `${level}%`, minHeight: level > 0 ? WIDTH / 2 : 0, backgroundColor: levelColor(level) },
                ]}
              />
            </View>
            <Icon name={NEED_ICONS[need.key]} size={15} color={theme.textMuted} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { flex: 1, alignItems: 'center', gap: 5 },
  track: { width: WIDTH, height: HEIGHT, borderRadius: WIDTH / 2, overflow: 'hidden', justifyContent: 'flex-end' },
  fill: { width: WIDTH, borderRadius: WIDTH / 2 },
});
