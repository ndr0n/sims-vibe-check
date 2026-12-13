/**
 * The meter itself: a thick glossy pill that fills from the left, green when
 * full, yellow in the middle, red when nearly empty, with a notch at each
 * quarter like a gauge.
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

import { levelShades } from '../features/needs/levelColor';
import { clampLevel } from '../features/needs/needs';
import { tick } from '../lib/haptics';
import { GLOSS } from '../theme/theme';
import { useIsDark, useTheme } from '../theme/useTheme';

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

/** At or below this the meter pulses. */
const URGENT_LEVEL = 20;

/** Where the gauge notches sit, as a share of the bar's width. */
const NOTCHES = ['25%', '50%', '75%'] as const;

/**
 * Where on the bar a tap landed, in pixels from its left edge.
 * Phones report it directly; in a browser a click only knows its place in the
 * window, so it is measured against the bar.
 */
function tapPosition(event: GestureResponderEvent): number | undefined {
  const native = event.nativeEvent as { locationX?: unknown; clientX?: unknown };
  if (typeof native.locationX === 'number') return native.locationX;
  const bar = event.currentTarget as unknown as { getBoundingClientRect?: () => { left: number } } | null;
  if (typeof native.clientX === 'number' && typeof bar?.getBoundingClientRect === 'function') {
    return native.clientX - bar.getBoundingClientRect().left;
  }
  return undefined;
}

export function NeedBar({ level, label, height = 30, onPreview, onCommit, testID }: NeedBarProps) {
  const theme = useTheme();
  const dark = useIsDark();
  const adjustable = onCommit !== undefined;
  const widthRef = useRef(0);
  // The level under the finger during the current drag (null: no drag, or nothing usable yet).
  const dragValue = useRef<number | null>(null);
  const dragEndedAt = useRef(0);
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

  /** The level for a horizontal position on the bar. Null when it cannot be worked out. */
  const levelAt = (x: number | undefined): number | null => {
    const width = widthRef.current;
    if (typeof x !== 'number' || !Number.isFinite(x) || !(width > 0)) return null;
    return clampLevel((x / width) * 100);
  };

  const dragTo = (x: number): boolean => {
    const next = levelAt(x);
    if (next === null || next === dragValue.current) return false;
    dragValue.current = next;
    setDragLevel(next);
    onPreview?.(next);
    return true;
  };

  const pan = usePanGesture({
    enabled: adjustable,
    runOnJS: true,
    // Start only on a clearly sideways move, and give up on a vertical one, so
    // the page can still be scrolled with a finger that lands on a bar.
    activeOffsetX: [-6, 6],
    failOffsetY: [-14, 14],
    onActivate: (event) => {
      dragValue.current = null;
      dragTo(event.x);
      tick();
    },
    onUpdate: (event) => {
      dragTo(event.x);
    },
    onDeactivate: () => {
      if (dragValue.current !== null) onCommit?.(dragValue.current);
      dragEndedAt.current = Date.now();
    },
    onFinalize: () => {
      dragValue.current = null;
      setDragLevel(null);
    },
  });

  const onLayout = (event: LayoutChangeEvent) => {
    widthRef.current = event.nativeEvent.layout.width;
  };

  const onTap = (event: GestureResponderEvent) => {
    if (!adjustable) return;
    // With a mouse, releasing a drag also produces a click: the drag already set the level.
    if (Date.now() - dragEndedAt.current < 350) return;
    const next = levelAt(tapPosition(event));
    if (next === null) return;
    tick();
    onCommit?.(next);
  };

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (!adjustable) return;
    if (event.nativeEvent.actionName === 'increment') onCommit?.(clampLevel(level + ACCESSIBILITY_STEP));
    if (event.nativeEvent.actionName === 'decrement') onCommit?.(clampLevel(level - ACCESSIBILITY_STEP));
  };

  // A meter in the red zone pulses gently, so it catches the eye.
  const urgent = shown <= URGENT_LEVEL;
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!urgent) {
      pulse.setValue(1);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.55, duration: 650, useNativeDriver: false }),
        Animated.timing(pulse, { toValue: 1, duration: 650, useNativeDriver: false }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse, urgent]);

  const shades = levelShades(shown);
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
      style={[
        styles.track,
        {
          height,
          borderRadius: height / 2,
          backgroundColor: theme.track,
          // The empty part looks pressed in.
          boxShadow: `inset 0px 2px 4px ${theme.shadow}`,
        },
      ]}>
      <Animated.View
        pointerEvents="none"
        style={[
          styles.fill,
          {
            width,
            opacity: pulse,
            // Keep the rounded end (and the knob) whole at very low levels.
            minWidth: adjustable ? height : shown > 0 ? height / 2 : 0,
            height,
            borderRadius: height / 2,
            backgroundColor: shades.base,
            backgroundImage: `linear-gradient(180deg, ${shades.light} 0%, ${shades.base} 55%, ${shades.dark} 100%)`,
          },
        ]}>
        {/* The shine along the top of the fill. */}
        <View
          style={[
            styles.gloss,
            {
              left: height * 0.3,
              right: height * 0.3,
              height: height * 0.26,
              borderRadius: height * 0.13,
              backgroundColor: `rgba(255, 255, 255, ${GLOSS})`,
            },
          ]}
        />
      </Animated.View>
      {/* A notch at each quarter, over the fill and the empty part alike. */}
      {NOTCHES.map((left) => (
        <View
          key={left}
          pointerEvents="none"
          style={[
            styles.notch,
            { left, backgroundColor: dark ? 'rgba(255, 255, 255, 0.1)' : 'rgba(10, 50, 80, 0.1)' },
          ]}
        />
      ))}
      {/* The knob rides the end of the fill, in a layer of its own above the notches. */}
      {adjustable ? (
        <Animated.View pointerEvents="none" style={[styles.knobLayer, { width, minWidth: height }]}>
          <View
            style={[
              styles.knob,
              { width: knobSize, height: knobSize, borderRadius: knobSize / 2, backgroundColor: theme.knob },
            ]}>
            <View
              style={{
                width: knobSize * 0.36,
                height: knobSize * 0.36,
                borderRadius: knobSize * 0.18,
                backgroundColor: shades.dark,
              }}
            />
          </View>
        </Animated.View>
      ) : null}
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
  fill: { justifyContent: 'center' },
  gloss: { position: 'absolute', top: 3 },
  notch: { position: 'absolute', top: 0, bottom: 0, width: 2, marginLeft: -1 },
  knobLayer: { position: 'absolute', left: 0, top: 0, bottom: 0, alignItems: 'flex-end', justifyContent: 'center' },
  knob: {
    marginRight: 4,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0px 1px 3px rgba(0, 0, 0, 0.3)',
  },
});
