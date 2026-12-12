import { ScrollView, StyleSheet, View } from 'react-native';

import { feelingsOf } from '../features/needs/feelings';
import { levelShades } from '../features/needs/levelColor';
import type { NeedLevels } from '../features/needs/needs';
import { alpha, shade, tint } from '../theme/color';
import { fonts, radius, spacing } from '../theme/theme';
import { useIsDark, useTheme } from '../theme/useTheme';
import { Icon } from './Icon';
import { NEED_ICONS } from './needIcons';
import { AppText } from './ui';

const HEIGHT = 30;

/**
 * How someone is feeling, as a row of small notes: one for each need that is
 * very low ("Exhausted") or very high ("Well fed"), most pressing first.
 *
 * Made to sit on the blue portrait panel. The row keeps one fixed height and
 * scrolls sideways instead of wrapping, so the meters below never move while
 * a bar is being dragged. Pass the panel's padding as `bleed` and the row
 * runs to the panel's edges, so a note cut off there reads as "more this way".
 */
export function FeelingChips({ levels, bleed = 0 }: { levels: NeedLevels; bleed?: number }) {
  const theme = useTheme();
  const dark = useIsDark();
  const feelings = feelingsOf(levels);

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={[styles.scroller, { marginHorizontal: -bleed }]}
      contentContainerStyle={[styles.row, { paddingHorizontal: bleed }]}
      accessibilityLabel={
        feelings.length > 0 ? `Feeling: ${feelings.map((feeling) => feeling.text).join(', ')}` : 'Nothing much to report'
      }
      testID="feelings">
      {feelings.length === 0 ? (
        <View style={[styles.chip, { backgroundColor: alpha(theme.onHero, 0.2) }]}>
          <Icon name="weather-sunny" size={15} color={theme.onHero} />
          <AppText variant="caption" color={theme.onHero} style={styles.text}>
            Nothing much to report
          </AppText>
        </View>
      ) : (
        feelings.map((feeling) => {
          const shades = levelShades(feeling.level);
          const ink = dark ? tint(shades.base, 0.6) : shades.ink;
          return (
            <View
              key={feeling.key}
              style={[
                styles.chip,
                {
                  backgroundColor: dark ? shade(shades.base, 0.62) : tint(shades.base, 0.84),
                  boxShadow: `0px 2px 0px ${dark ? shade(shades.base, 0.76) : shade(shades.base, 0.18)}`,
                },
              ]}>
              <Icon name={NEED_ICONS[feeling.key]} size={15} color={ink} />
              <AppText variant="caption" color={ink} style={styles.text}>
                {feeling.text}
              </AppText>
            </View>
          );
        })
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroller: { flexGrow: 0, height: HEIGHT },
  row: { alignItems: 'flex-start', gap: spacing.sm },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: HEIGHT - 2,
    paddingLeft: spacing.sm + 1,
    paddingRight: spacing.md,
    borderRadius: radius.pill,
  },
  text: { fontFamily: fonts.heavy },
});
