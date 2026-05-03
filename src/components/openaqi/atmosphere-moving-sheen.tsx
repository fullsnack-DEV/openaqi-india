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

  if (width < 8 || height < 8) {
    return null;
  }

  const style = useAnimatedStyle(() => {
    const p = drift.value;
    const wobble = (p - 0.5) * 2;
    return {
      opacity: 0.28 + p * 0.14,
      transform: [
        { translateX: wobble * -42 },
        { translateY: wobble * 26 },
        { rotate: `${wobble * -3.5}deg` },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, style]}
    >
      <LinearGradient
        colors={[
          "rgba(2,5,14,0.72)",
          "rgba(8,12,24,0.32)",
          "rgba(0,0,0,0)",
        ]}
        locations={[0, 0.42, 1]}
        start={{ x: 0.15, y: 0 }}
        end={{ x: 0.92, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
});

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
    const baseOp = nightMuted ? 0.28 : 0.55;
    const pulse = nightMuted ? p * 0.1 : p * 0.2;
    return {
      opacity: baseOp + pulse,
      transform: [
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
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
    </Animated.View>
  );
}
