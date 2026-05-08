import { LinearGradient } from "expo-linear-gradient";
import { memo, useEffect } from "react";
import { StyleSheet, useWindowDimensions } from "react-native";
import Animated, {
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import { OpenAqiTokens } from "@/constants/theme";

type Props = {
  sheen: [string, string];
  /** Softer day sheen so stacked night layers stay readable. */
  nightMuted?: boolean;
};

/**
 * Soft moving gradient veil — Expo LinearGradient + Reanimated only.
 * Avoids @shopify/react-native-skia here so Skia’s Reanimated proxy is never loaded
 * for this layer (fixes Expo Go / version skew “reanimated not installed” noise).
 */
export const AtmosphereMovingSheen = memo(function AtmosphereMovingSheen({
  sheen,
  nightMuted,
}: Props) {
  const { width, height } = useWindowDimensions();
  const drift = useSharedValue(0);

  useEffect(() => {
    drift.value = withRepeat(
      withTiming(1, {
        duration: OpenAqiTokens.motion.slow,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
  }, [drift]);

  if (width < 8 || height < 8) {
    return null;
  }

  return (
    <MovingSheen sheen={sheen} drift={drift} nightMuted={nightMuted} />
  );
});

/** Slower drift + deep blue wash — reads as cloud / night air moving overhead. */
const NIGHT_VEIL_MS = 38_000;

export const NightMovingVeil = memo(function NightMovingVeil() {
  const { width, height } = useWindowDimensions();
  const drift = useSharedValue(0);

  useEffect(() => {
    drift.value = withRepeat(
      withTiming(1, {
        duration: NIGHT_VEIL_MS,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
  }, [drift]);

  const style = useAnimatedStyle(() => {
    const p = drift.value;
    const wobble = (p - 0.5) * 2;
    return {
      opacity: 0.16 + p * 0.1,
      transform: [
        { translateX: wobble * -8 },
        { translateY: wobble * 18 },
        { rotate: `${wobble * -1.2}deg` },
      ],
    };
  });

  if (width < 8 || height < 8) {
    return null;
  }

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
    >
      <LinearGradient
        colors={[
          "rgba(2,6,14,0.38)",
          "rgba(4,8,18,0.2)",
          "rgba(0,0,0,0)",
        ]}
        locations={[0, 0.38, 1]}
        start={{ x: 0.5, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
});

/**
 * Cloudy sky pass: broad horizontal cloud banks and a darker screen tint.
 * Runs on UI-thread transforms for smooth motion.
 */

function MovingSheen({
  sheen,
  drift,
  nightMuted,
}: {
  sheen: [string, string];
  drift: SharedValue<number>;
  nightMuted?: boolean;
}) {
  const style = useAnimatedStyle(() => {
    const p = drift.value;
    const wobble = (p - 0.5) * 2;
    const baseOp = nightMuted ? 0.18 : 0.55;
    const pulse = nightMuted ? p * 0.06 : p * 0.2;
    return {
      opacity: baseOp + pulse,
      transform: nightMuted
        ? [{ translateY: wobble * -14 }]
        : [
            { translateX: wobble * 28 },
            { translateY: wobble * -22 },
            { rotate: `${wobble * 4}deg` },
          ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
    >
      <LinearGradient
        colors={sheen}
        start={
          nightMuted ? { x: 0.5, y: 0 } : { x: 0, y: 0 }
        }
        end={
          nightMuted ? { x: 0.5, y: 1 } : { x: 1, y: 1 }
        }
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}
