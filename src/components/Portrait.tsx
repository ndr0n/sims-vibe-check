import { StyleSheet, View } from 'react-native';

import { thoughtOf } from '../features/needs/feelings';
import { levelShades } from '../features/needs/levelColor';
import { needDefinition, type NeedLevels } from '../features/needs/needs';
import { vibeOf } from '../features/needs/vibe';
import { verticalGradient } from '../theme/theme';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { NEED_COLORS, NEED_ICONS } from './needIcons';

interface PortraitProps {
  emoji: string;
  /** A `#rrggbb` colour. */
  color: string;
  levels: NeedLevels;
  size?: number;
}

/**
 * A person's portrait with their mood around it: a ring in the colour of
 * their overall vibe and, when one need is running low, a thought bubble
 * showing which one is on their mind.
 */
export function Portrait({ emoji, color, levels, size = 48 }: PortraitProps) {
  const shades = levelShades(vibeOf(levels).score);
  const thought = thoughtOf(levels);
  const ring = Math.max(3, Math.round(size * 0.07));
  const outer = size + ring * 2;
  const bubble = Math.max(22, Math.round(size * 0.44));
  // Room for the bubble is always kept, so nothing moves when it appears.
  const overhang = Math.round(bubble * 0.5);
  const dot = Math.round(bubble * 0.3);
  const smallDot = Math.round(bubble * 0.18);

  return (
    <View style={{ width: outer + overhang, height: outer }}>
      <View
        style={[
          styles.ring,
          {
            width: outer,
            height: outer,
            borderRadius: outer / 2,
            backgroundColor: shades.base,
            backgroundImage: verticalGradient(shades.light, shades.base),
            boxShadow: `0px 2px 0px ${shades.dark}`,
          },
        ]}>
        <Avatar emoji={emoji} color={color} size={size} />
      </View>
      {thought ? (
        <View
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Thinking about ${needDefinition(thought).label.toLowerCase()}`}
          style={styles.thought}
          testID="thought-bubble">
          <View
            style={[
              styles.puff,
              { width: smallDot, height: smallDot, borderRadius: smallDot / 2, right: bubble * 0.98, top: bubble * 0.74 },
            ]}
          />
          <View
            style={[styles.puff, { width: dot, height: dot, borderRadius: dot / 2, right: bubble * 0.7, top: bubble * 0.5 }]}
          />
          <View
            style={[styles.puff, { width: bubble, height: bubble, borderRadius: bubble / 2, right: 0, top: -bubble * 0.24 }]}>
            <Icon name={NEED_ICONS[thought]} size={Math.round(bubble * 0.6)} color={NEED_COLORS[thought]} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { alignItems: 'center', justifyContent: 'center' },
  thought: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  puff: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 1px 3px rgba(0, 30, 60, 0.3)',
  },
});
