import { StyleSheet, View } from 'react-native';

/**
 * The app's mark: three meters at different levels on a violet tile.
 * Drawn with plain views so it is identical everywhere (the store icon in
 * assets/images uses the same design).
 */
export function AppMark({ size = 88 }: { size?: number }) {
  const bar = size * 0.13;
  const inner = size * 0.6;
  const bars: { fill: number; color: string }[] = [
    { fill: 0.9, color: '#3DD68C' },
    { fill: 0.58, color: '#FFC53D' },
    { fill: 0.3, color: '#FF6B6B' },
  ];
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel="App logo"
      style={[styles.tile, { width: size, height: size, borderRadius: size * 0.24, gap: size * 0.08 }]}>
      {bars.map((entry) => (
        <View
          key={entry.color}
          style={[styles.track, { width: inner, height: bar, borderRadius: bar / 2 }]}>
          <View
            style={{ width: inner * entry.fill, height: bar, borderRadius: bar / 2, backgroundColor: entry.color }}
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { backgroundColor: '#6C5CE7', alignItems: 'center', justifyContent: 'center' },
  track: { backgroundColor: 'rgba(255, 255, 255, 0.22)', overflow: 'hidden' },
});
