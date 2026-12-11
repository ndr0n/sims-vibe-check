import { StyleSheet, View } from 'react-native';

import { levelColor } from '../features/needs/levelColor';
import type { NeedDefinition } from '../features/needs/needs';
import { spacing } from '../theme/theme';
import { Icon } from './Icon';
import { NeedBar } from './NeedBar';
import { NEED_ICONS } from './needIcons';
import { AppText } from './ui';

interface NeedRowProps {
  need: NeedDefinition;
  level: number;
  onPreview?: (level: number) => void;
  onCommit?: (level: number) => void;
}

function hintFor(need: NeedDefinition, level: number): string | null {
  if (level <= 25) return need.lowHint;
  if (level >= 80) return need.highHint;
  return null;
}

/** One need: icon, name, a short mood hint, the number, and the bar. */
export function NeedRow({ need, level, onPreview, onCommit }: NeedRowProps) {
  const color = levelColor(level);
  const hint = hintFor(need, level);
  return (
    <View style={styles.row}>
      <View style={styles.header}>
        <View style={[styles.iconBadge, { backgroundColor: `${color}26` }]}>
          <Icon name={NEED_ICONS[need.key]} size={18} color={color} />
        </View>
        <AppText variant="label">{need.label}</AppText>
        {hint ? (
          <AppText variant="caption" numberOfLines={1} style={styles.hint}>
            {hint}
          </AppText>
        ) : (
          <View style={styles.hint} />
        )}
        <AppText variant="label" style={styles.value} testID={`need-value-${need.key}`}>
          {level}
        </AppText>
      </View>
      <NeedBar
        level={level}
        label={`${need.label}, ${level} out of 100`}
        onPreview={onPreview}
        onCommit={onCommit}
        testID={`need-bar-${need.key}`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  iconBadge: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  hint: { flex: 1 },
  value: { minWidth: 30, textAlign: 'right', fontVariant: ['tabular-nums'] },
});
