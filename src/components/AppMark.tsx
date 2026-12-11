import { StyleSheet, View } from 'react-native';

import { tint } from '../theme/color';
import { verticalGradient } from '../theme/theme';

const TILE_TOP = '#45B4FF';
const TILE_BOTTOM = '#1583DC';

/**
 * The app's mark: three glossy meters at different levels on a sky-blue tile.
 * Drawn with plain views so it is identical everywhere (the store icon in
 * assets/images uses the same design, see scripts/make-icons.mts).
 */
export function AppMark({ size = 88 }: { size?: number }) {
  const bar = size * 0.15;
  const inner = size * 0.62;
  const bars: { fill: number; color: string }[] = [
    { fill: 0.92, color: '#2BC45D' },
    { fill: 0.6, color: '#FFC41F' },
    { fill: 0.32, color: '#EB4D3D' },
  ];
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="App logo"
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: size * 0.26,
          gap: size * 0.075,
          boxShadow: `0px ${size * 0.06}px ${size * 0.16}px rgba(20, 90, 150, 0.3), inset 0px 2px 0px rgba(255, 255, 255, 0.45)`,
        },
      ]}>
      {bars.map((entry) => (
        <View
          key={entry.color}
          style={[styles.track, { width: inner, height: bar, borderRadius: bar / 2 }]}>
          <View
            style={{
              width: inner * entry.fill,
              height: bar,
              borderRadius: bar / 2,
              backgroundColor: entry.color,
              backgroundImage: verticalGradient(tint(entry.color, 0.4), entry.color),
            }}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: TILE_BOTTOM,
    backgroundImage: verticalGradient(TILE_TOP, TILE_BOTTOM),
    alignItems: 'center',
    justifyContent: 'center',
  },
  track: { backgroundColor: 'rgba(255, 255, 255, 0.3)', overflow: 'hidden' },
});
