import { StyleSheet, View } from 'react-native';

import { levelShades } from '../features/needs/levelColor';
import type { NeedDefinition } from '../features/needs/needs';
import { alpha } from '../theme/color';
import { fonts, radius, spacing } from '../theme/theme';
import { useIsDark } from '../theme/useTheme';
import { NeedBar } from './NeedBar';
import { NEED_COLORS, NEED_ICONS } from './needIcons';
import { AppText, IconBadge } from './ui';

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

/** One need: its round badge, then its name, a short mood hint and the number above the meter. */
export function NeedRow({ need, level, onPreview, onCommit }: NeedRowProps) {
  const dark = useIsDark();
  const shades = levelShades(level);
  const hint = hintFor(need, level);
  return (
    <View style={styles.row}>
      <IconBadge icon={NEED_ICONS[need.key]} color={NEED_COLORS[need.key]} size={46} />
      <View style={styles.main}>
        <View style={styles.header}>
          <AppText variant="label" style={styles.name}>
            {need.label}
          </AppText>
          {hint ? (
            <AppText variant="caption" numberOfLines={1} style={styles.hint}>
              {hint}
            </AppText>
          ) : (
            <View style={styles.hint} />
          )}
          <View style={[styles.valuePill, { backgroundColor: alpha(shades.base, dark ? 0.24 : 0.2) }]}>
            <AppText
              variant="label"
              color={dark ? shades.light : shades.ink}
              style={styles.value}
              testID={`need-value-${need.key}`}>
              {level}
            </AppText>
          </View>
        </View>
        <NeedBar
          level={level}
          label={`${need.label}, ${level} out of 100`}
          onPreview={onPreview}
          onCommit={onCommit}
          testID={`need-bar-${need.key}`}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  main: { flex: 1, minWidth: 0, gap: 6 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  name: { fontSize: 16, lineHeight: 22 },
  hint: { flex: 1 },
  valuePill: { minWidth: 40, paddingHorizontal: spacing.sm, paddingVertical: 1, borderRadius: radius.pill },
  value: { textAlign: 'center', fontFamily: fonts.black, fontVariant: ['tabular-nums'] },
});
