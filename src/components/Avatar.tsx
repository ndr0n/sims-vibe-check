import { StyleSheet, Text, View } from 'react-native';

interface AvatarProps {
  emoji: string;
  color: string;
  size?: number;
}

/** An emoji on a coloured circle. */
export function Avatar({ emoji, color, size = 48 }: AvatarProps) {
  return (
    <View
      accessible={false}
      style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }]}>
      <Text style={{ fontSize: size * 0.52, lineHeight: size * 0.7 }} allowFontScaling={false}>
        {emoji}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
});
