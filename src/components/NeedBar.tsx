/**
 * The meter itself.
 *
 * Read-only by default. Pass `onCommit` to make it adjustable:
 *   - drag sideways to change it (vertical drags still scroll the page)
 *   - tap anywhere on the bar to jump there
 *   - screen readers get increment / decrement actions
 */

import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  View,
  type AccessibilityActionEvent,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';

import { levelColor } from '../features/needs/levelColor';
import { clampLevel } from '../features/needs/needs';
import { tick } from '../lib/haptics';
import { useTheme } from '../theme/useTheme';

interface NeedBarProps {
  level: number;
  label: string;
  height?: number;
  /** Called continuously while dragging (show it, do not save it). */
  onPreview?: (level: number) => void;
  /** Called when the bar is released or tapped. Makes the bar adjustable. */
  onCommit?: (level: number) => void;
  testID?: string;
}

const ACCESSIBILITY_STEP = 10;

export function NeedBar({ level, label, height = 30, onPreview, onCommit, testID }: NeedBarProps) {
  const theme = useTheme();
  const adjustable = onCommit !== undefined;
  const widthRef = useRef(0);
  const lastDragLevel = useRef(level);
  const [dragLevel, setDragLevel] = useState<number | null>(null);
  const shown = dragLevel ?? level;

  // Smooth the fill when the level changes on its own (a friend's live update),
  // but follow the finger exactly while dragging.
  const [fill] = useState(() => new Animated.Value(level));
  const dragging = dragLevel !== null;
  useEffect(() => {
    if (dragging) {
      fill.setValue(shown);
      return undefined;
    }
    const animation = Animated.timing(fill, { toValue: shown, duration: 220, useNativeDriver: false });
    animation.start();
    return () => animation.stop();
  }, [fill, shown, dragging]);

  const levelAt = (x: number): number => {
    const width = widthRef.current;
    return width > 0 ? clampLevel((x / width) * 100) : level;
  };

  const pan = usePanGesture({
    enabled: adjustable,
    runOnJS: true,
    // Start only on a clearly sideways move, and give up on a vertical one, so
    // the page can still be scrolled with a finger that lands on a bar.
    activeOffsetX: [-6, 6],
    failOffsetY: [-14, 14],
    onActivate: (event) => {
      const next = levelAt(event.x);
      lastDragLevel.current = next;
      setDragLevel(next);
      onPreview?.(next);
      tick();
    },
    onUpdate: (event) => {
      const next = levelAt(event.x);
      if (next === lastDragLevel.current) return;
      lastDragLevel.current = next;
      setDragLevel(next);
      onPreview?.(next);
    },
    onDeactivate: () => {
      onCommit?.(lastDragLevel.current);
    },
    onFinalize: () => {
      setDragLevel(null);
    },
  });

  const onLayout = (event: LayoutChangeEvent) => {
    widthRef.current = event.nativeEvent.layout.width;
  };

  const onTap = (event: GestureResponderEvent) => {
    if (!adjustable) return;
    const next = levelAt(event.nativeEvent.locationX);
    tick();
    onCommit?.(next);
  };

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (!adjustable) return;
    if (event.nativeEvent.actionName === 'increment') onCommit?.(clampLevel(level + ACCESSIBILITY_STEP));
    if (event.nativeEvent.actionName === 'decrement') onCommit?.(clampLevel(level - ACCESSIBILITY_STEP));
  };

  const color = levelColor(shown);
  const knobSize = height - 8;
  const width = fill.interpolate({ inputRange: [0, 100], outputRange: ['0%', '100%'] });

  const track = (
    <Pressable
      accessible
      accessibilityRole={adjustable ? 'adjustable' : 'progressbar'}
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: shown }}
      accessibilityActions={adjustable ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={onAccessibilityAction}
      disabled={!adjustable}
      onPress={onTap}
      onLayout={onLayout}
      testID={testID}
      style={[styles.track, { height, borderRadius: height / 2, backgroundColor: theme.track }]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fill,
          {
            width,
            // Keep the rounded end (and the knob) whole at very low levels.
            minWidth: adjustable ? height : shown > 0 ? height / 2 : 0,
            height,
            borderRadius: height / 2,
            backgroundColor: color,
          },
        ]}>
        {adjustable ? (
          <View
            style={[
              styles.knob,
              { width: knobSize, height: knobSize, borderRadius: knobSize / 2, backgroundColor: theme.knob },
            ]}
          />
        ) : null}
      </Animated.View>
    </Pressable>
  );

  if (!adjustable) return track;
  // touch-action: on the web, let the browser keep vertical scrolling while
  // sideways drags go to the bar.
  return (
    <GestureDetector gesture={pan} touchAction="pan-y" userSelect="none">
      {track}
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden', justifyContent: 'center' },
  fill: { alignItems: 'flex-end', justifyContent: 'center' },
  knob: {
    marginRight: 4,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
});
