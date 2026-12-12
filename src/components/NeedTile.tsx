import { StyleSheet, View } from 'react-native';

import { levelShades } from '../features/needs/levelColor';
import type { NeedDefinition } from '../features/needs/needs';
import { useTrend } from '../lib/useTrend';
import { fonts, spacing } from '../theme/theme';
import { useIsDark, useTheme } from '../theme/useTheme';
import { Icon } from './Icon';
import { NeedBar } from './NeedBar';
import { NEED_COLORS, NEED_ICONS } from './needIcons';
import { AppText, IconBadge } from './ui';

/**
 * One need in the compact, read-only panel: its badge and name over a slim
 * meter with the number beside it. Two of these fit side by side, so all
 * eight needs are on screen at once. A small arrow shows for a few seconds
 * when the level has just gone up or down.
 */
export function NeedTile({ need, level }: { need: NeedDefinition; level: number }) {
  const theme = useTheme();
  const dark = useIsDark();
  const shades = levelShades(level);
  const trend = useTrend(level);
  return (
    <View style={styles.tile}>
      <View style={styles.header}>
        <IconBadge icon={NEED_ICONS[need.key]} color={NEED_COLORS[need.key]} size={24} />
        <AppText variant="label" numberOfLines={1} style={styles.name}>
          {need.label}
        </AppText>
        {trend ? (
          <Icon
            name={trend === 'up' ? 'arrow-up-bold' : 'arrow-down-bold'}
            size={15}
            color={trend === 'up' ? theme.success : theme.danger}
            accessibilityLabel={trend === 'up' ? 'Going up' : 'Going down'}
          />
        ) : null}
      </View>
      <View style={styles.meter}>
        <View style={styles.bar}>
          <NeedBar
            level={level}
            label={`${need.label}, ${level} out of 100`}
            height={18}
            testID={`need-bar-${need.key}`}
          />
        </View>
        <AppText variant="label" color={dark ? shades.light : shades.ink} style={styles.value}>
          {level}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Two to a row: each takes just under half, and grows to fill what is left.
  tile: { flexBasis: '40%', flexGrow: 1, minWidth: 0, gap: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 },
  name: { flexShrink: 1, fontSize: 14, lineHeight: 20 },
  meter: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs + 2 },
  bar: { flex: 1, minWidth: 0 },
  value: { minWidth: 22, textAlign: 'right', fontFamily: fonts.black, fontVariant: ['tabular-nums'] },
});
