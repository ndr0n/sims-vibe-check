import { StyleSheet, View } from 'react-native';

import { levelColor } from '../features/needs/levelColor';
import type { Vibe } from '../features/needs/vibe';
import { radius, spacing } from '../theme/theme';
import { AppText } from './ui';

/** A coloured pill with the overall vibe, e.g. "Good vibes · 72". */
export function VibeBadge({ vibe, large = false }: { vibe: Vibe; large?: boolean }) {
  const color = levelColor(vibe.score);
  return (
    <View
      accessible
      accessibilityLabel={`Overall vibe: ${vibe.label}, ${vibe.score} out of 100`}
      style={[styles.pill, large && styles.large, { backgroundColor: `${color}26` }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <AppText variant={large ? 'label' : 'caption'} color={color} style={styles.text}>
        {vibe.label} · {vibe.score}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  large: { paddingHorizontal: spacing.md, paddingVertical: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontWeight: '700' },
});
