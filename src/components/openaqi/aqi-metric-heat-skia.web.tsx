import { memo, useEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  type SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";

import type { DigitHitRect } from "./aqi-metric-rain-skia";

type HeatProps = {
  active: boolean;
  digitHitRect: DigitHitRect | null;
  height: number;
  tempCelsius?: number | null;
  width: number;
};

type SteamSeed = {
  alpha: number;
  drift: number;
  height: number;
  phase: number;
  rise: number;
  width: number;
  xRatio: number;
};

const STEAM_COUNT = 18;
const LOOP_MS = 1850;

function fract(value: number) {
  return value - Math.floor(value);
}

function noise(index: number, salt: number) {
  return fract(Math.sin((index + 1) * (12.9898 + salt * 31.415)) * 43758.5453);
}

function makeSteamSeeds(scale: number) {
  return Array.from({ length: STEAM_COUNT }, (_, index): SteamSeed => ({
    alpha: 0.22 + noise(index, 0.18) * 0.28,
    drift: (-30 + noise(index, 0.92) * 60) * scale,
    height: (32 + noise(index, 0.68) * 56) * scale,
    phase: noise(index, 0.21),
    rise: (42 + noise(index, 0.77) * 88) * scale,
    width: (2 + noise(index, 1.31) * 3.2) * scale,
    xRatio: noise(index, 0.09),
  }));
}

function SteamWebWisp({
  progress,
  seed,
  topY,
  x,
}: {
  progress: SharedValue<number>;
  seed: SteamSeed;
  topY: number;
  x: number;
}) {
  const style = useAnimatedStyle(() => {
    const raw = progress.value * 1.34 + seed.phase;
    const life = raw - Math.floor(raw);
    const fade = Math.sin(Math.PI * Math.max(0, Math.min(1, life)));
    const curl = Math.sin(life * Math.PI * 3 + seed.phase * 8) * 10;

    return {
      opacity: seed.alpha * fade,
      transform: [
        { translateX: seed.drift * life + curl },
        { translateY: -life * seed.rise },
        { scaleY: 0.75 + life * 0.8 },
      ],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.wisp,
        {
          backgroundColor: "rgba(255, 174, 94, 0.28)",
          height: seed.height,
          left: x,
          top: topY,
          width: seed.width,
        },
        style,
      ]}
    />
  );
}

export const AqiMetricHeatSkia = memo(function AqiMetricHeatSkia({
  active,
  digitHitRect,
  height,
  width,
}: HeatProps) {
  const hasDigitBounds = Boolean(digitHitRect && digitHitRect.width > 4);
  const topY = hasDigitBounds ? digitHitRect!.y + digitHitRect!.height * 0.1 : 0;
  const hitLeft = hasDigitBounds ? digitHitRect!.x : 0;
  const hitRight = hasDigitBounds ? digitHitRect!.x + digitHitRect!.width : width;
  const span = Math.max(16, hitRight - hitLeft);
  const scale = Math.max(0.88, Math.min(1.24, width / 260));
  const progress = useSharedValue(0);
  const seeds = useMemo(() => makeSteamSeeds(scale), [scale]);

  useEffect(() => {
    if (!active || width < 8 || height < 8) {
      cancelAnimation(progress);
      progress.value = 0;
      return;
    }

    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: LOOP_MS, easing: Easing.linear }),
      -1,
      false,
    );

    return () => {
      cancelAnimation(progress);
    };
  }, [active, height, progress, width]);

  if (!active || width < 8 || height < 8) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.fill}>
      {seeds.map((seed, index) => (
        <SteamWebWisp
          key={`web-steam-${index}`}
          progress={progress}
          seed={seed}
          topY={topY}
          x={hitLeft + seed.xRatio * span}
        />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFillObject,
    overflow: "visible",
  },
  wisp: {
    borderRadius: 999,
    position: "absolute",
    shadowColor: "#ffb269",
    shadowOffset: { height: 0, width: 0 },
    shadowOpacity: 0.28,
    shadowRadius: 10,
  },
});
