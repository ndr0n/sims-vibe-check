import { StyleSheet, View } from 'react-native';

import { levelShades } from '../features/needs/levelColor';
import type { Vibe, VibeTier } from '../features/needs/vibe';
import { fonts, radius, spacing, verticalGradient } from '../theme/theme';
import { Icon, type IconName } from './Icon';
import { AppText } from './ui';

const FACES: Record<VibeTier, IconName> = {
  thriving: 'emoticon-excited',
  good: 'emoticon-happy',
  okay: 'emoticon-neutral',
  low: 'emoticon-sad',
  critical: 'emoticon-dead',
};

/** A glossy pill with a face and the overall vibe, e.g. "Good vibes · 72". */
export function VibeBadge({ vibe, large = false }: { vibe: Vibe; large?: boolean }) {
  const shades = levelShades(vibe.score);
  return (
    <View
      accessible
      accessibilityLabel={`Overall vibe: ${vibe.label}, ${vibe.score} out of 100`}
      style={[
        styles.pill,
        large && styles.large,
        {
          backgroundColor: shades.base,
          backgroundImage: verticalGradient(shades.light, shades.base),
          boxShadow: `0px 2px 0px ${shades.dark}, inset 0px 1px 0px rgba(255, 255, 255, 0.55)`,
        },
      ]}>
      <Icon name={FACES[vibe.tier]} size={large ? 22 : 17} color={shades.ink} />
      <AppText variant={large ? 'label' : 'caption'} color={shades.ink} style={styles.text} numberOfLines={1}>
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
    gap: 5,
    paddingLeft: spacing.sm,
    paddingRight: spacing.sm + 3,
    paddingVertical: 3,
    marginBottom: 2,
    borderRadius: radius.pill,
  },
  large: { paddingLeft: spacing.sm + 2, paddingRight: spacing.md + 2, paddingVertical: 6, gap: 7 },
  text: { fontFamily: fonts.black },
});
