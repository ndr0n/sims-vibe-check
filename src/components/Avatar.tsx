import { StyleSheet, Text, View } from 'react-native';

import { tint } from '../theme/color';
import { raisedShadow, verticalGradient } from '../theme/theme';
import { useTheme } from '../theme/useTheme';

interface AvatarProps {
  emoji: string;
  /** A `#rrggbb` colour. */
  color: string;
  size?: number;
}

/** A round portrait: an emoji on the person's colour, in a white ring. */
export function Avatar({ emoji, color, size = 48 }: AvatarProps) {
  const theme = useTheme();
  const ring = Math.max(2, Math.round(size * 0.06));
  return (
    <View
      accessible={false}
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: ring,
          backgroundColor: color,
          backgroundImage: verticalGradient(tint(color, 0.35), color),
          boxShadow: raisedShadow(theme),
        },
      ]}>
      <Text style={{ fontSize: size * 0.48, lineHeight: size * 0.66 }} allowFontScaling={false}>
        {emoji}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', borderColor: '#FFFFFF' },
});
