import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** A light tick, where the device supports it. Never throws. */
export function tick(): void {
  if (Platform.OS === 'web') return;
  Haptics.selectionAsync().catch(() => undefined);
}

export function success(): void {
  if (Platform.OS === 'web') return;
  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
}
