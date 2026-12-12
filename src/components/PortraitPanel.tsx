import { StyleSheet, View } from 'react-native';

import { needDefinition, type NeedLevels } from '../features/needs/needs';
import { vibeOf } from '../features/needs/vibe';
import { alpha } from '../theme/color';
import { panelShadow, radius, spacing, verticalGradient } from '../theme/theme';
import { useTheme } from '../theme/useTheme';
import { FeelingChips } from './FeelingChips';
import { Portrait } from './Portrait';
import { VibeBadge } from './VibeBadge';
import { AppText } from './ui';

interface PortraitPanelProps {
  emoji: string;
  /** A `#rrggbb` colour. */
  color: string;
  levels: NeedLevels;
  title: string;
  subtitle: string;
}

/**
 * The blue panel at the top of a person's needs: their portrait with its mood
 * ring and thought bubble, who they are, the overall vibe, and a row of notes
 * on how they are feeling.
 */
export function PortraitPanel({ emoji, color, levels, title, subtitle }: PortraitPanelProps) {
  const theme = useTheme();
  const vibe = vibeOf(levels);
  const lowest = needDefinition(vibe.lowest);
  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: theme.heroBottom,
          backgroundImage: verticalGradient(theme.heroTop, theme.heroBottom),
          boxShadow: `${panelShadow(theme, theme.chromeEdge)}, inset 0px 2px 0px rgba(255, 255, 255, 0.35)`,
        },
      ]}>
      <View style={styles.who}>
        <Portrait emoji={emoji} color={color} levels={levels} size={64} />
        <View style={styles.names}>
          <AppText variant="title" color={theme.onHero} numberOfLines={1} style={styles.title}>
            {title}
          </AppText>
          <AppText color={alpha(theme.onHero, 0.9)} numberOfLines={1}>
            {subtitle}
          </AppText>
        </View>
      </View>
      <View style={styles.vibeRow}>
        <VibeBadge vibe={vibe} large />
        <AppText variant="caption" color={alpha(theme.onHero, 0.92)} style={styles.lowest} numberOfLines={1}>
          Lowest: {lowest.label} ({levels[vibe.lowest]})
        </AppText>
      </View>
      <FeelingChips levels={levels} bleed={spacing.lg} />
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderRadius: radius.lg, padding: spacing.lg, gap: spacing.md },
  who: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  names: { flex: 1, minWidth: 0 },
  title: { fontSize: 28, lineHeight: 34 },
  vibeRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  lowest: { flex: 1, textAlign: 'right' },
});
