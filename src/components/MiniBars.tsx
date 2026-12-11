import { StyleSheet, View } from 'react-native';

import { levelColor } from '../features/needs/levelColor';
import { NEEDS, type NeedLevels } from '../features/needs/needs';
import { spacing } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { Icon } from './Icon';
import { NEED_ICONS } from './needIcons';

/** All eight needs at a glance, for a friend's card: two columns of slim bars. */
export function MiniBars({ levels }: { levels: NeedLevels }) {
  const theme = useTheme();
  return (
    <View style={styles.grid}>
      {NEEDS.map((need) => {
        const level = levels[need.key];
        return (
          <View
            key={need.key}
            style={styles.cell}
            accessible
            accessibilityLabel={`${need.label} ${level} out of 100`}>
            <Icon name={NEED_ICONS[need.key]} size={14} color={theme.textMuted} />
            <View style={[styles.track, { backgroundColor: theme.track }]}>
              <View
                style={[
                  styles.fill,
                  { width: `${level}%`, minWidth: level > 0 ? 4 : 0, backgroundColor: levelColor(level) },
                ]}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.lg, rowGap: spacing.sm },
  cell: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, width: '46%', flexGrow: 1 },
  track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});
