import createQrCode from 'qrcode-generator';
import { View } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';

interface QrCodeProps {
  value: string;
  size?: number;
}

/** A QR code drawn as one SVG path. Always dark-on-white so every camera can read it. */
export function QrCode({ value, size = 180 }: QrCodeProps) {
  const qr = createQrCode(0, 'M');
  qr.addData(value);
  qr.make();
  const count = qr.getModuleCount();
  const quiet = 2;
  const total = count + quiet * 2;

  let path = '';
  for (let row = 0; row < count; row += 1) {
    for (let column = 0; column < count; column += 1) {
      if (qr.isDark(row, column)) path += `M${column + quiet} ${row + quiet}h1v1h-1z`;
    }
  }

  return (
    <View accessible accessibilityRole="image" accessibilityLabel="QR code for your invite link">
      <Svg width={size} height={size} viewBox={`0 0 ${total} ${total}`}>
        <Rect x={0} y={0} width={total} height={total} fill="#FFFFFF" />
        <Path d={path} fill="#000000" />
      </Svg>
    </View>
  );
}
