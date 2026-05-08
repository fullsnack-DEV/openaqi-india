/**
 * Skia heat wisps from the top edge of the AQI digits. The animation is driven
 * by one repeating shared value so Expo Go does not run custom frame mutation.
 */
import {
  BlurMask,
  Canvas,
  Circle,
  Group,
  Line,
  vec,
} from "@shopify/react-native-skia";
import { memo, useEffect, useMemo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import {
  cancelAnimation,
  Easing,
  type SharedValue,
  useDerivedValue,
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

type HeatLayout = {
  active: number;
  baselineY: number;
  drive: number;
  hitLeft: number;
  hitRight: number;
  topY: number;
  w: number;
};

type FlameSeed = {
  alpha: number;
  color: string;
  phase: number;
  r: number;
  rise: number;
  sway: number;
  xRatio: number;
};

type WispSeed = {
  alpha: number;
  color: string;
  drift: number;
  phase: number;
  rise: number;
  stroke: number;
  xRatio: number;
};

type SmokeSeed = {
  alpha: number;
  drift: number;
  phase: number;
  r: number;
  rise: number;
  xRatio: number;
};

type EmberSeed = {
  alpha: number;
  phase: number;
  r: number;
  xRatio: number;
};

const FLAME_COUNT = 18;
const WISP_COUNT = 26;
const BASE_SMOKE_COUNT = 16;
const EMBER_COUNT = 22;
const FALLBACK_DIGIT_HEIGHT = 108;
const LOOP_MS = 7600;
const LOOP_TILES = [0, 0.5] as const;

function heatDrive(tempCelsius?: number | null) {
  if (tempCelsius == null || !Number.isFinite(tempCelsius)) {
    return 0.8;
  }
  if (tempCelsius < 35) {
    return 0;
  }
  return Math.min(1.55, 0.78 + ((tempCelsius - 35) / 8) * 0.77);
}

function fogDensityFromTemp(tempCelsius?: number | null) {
  if (tempCelsius == null || !Number.isFinite(tempCelsius)) {
    return 0.95;
  }
  if (tempCelsius < 30) {
    return 0.78;
  }
  if (tempCelsius < 35) {
    return 0.9;
  }
  if (tempCelsius >= 40) {
    return 1.7;
  }
  if (tempCelsius >= 38) {
    return 1.45;
  }
  if (tempCelsius >= 37) {
    return 1.25;
  }
  if (tempCelsius >= 35) {
    return 1.1;
  }
  return 0.95;
}

function fogColorFromTemp(tempCelsius?: number | null) {
  if (tempCelsius == null || !Number.isFinite(tempCelsius)) {
    return "rgba(208, 186, 162, 0.8)";
  }
  if (tempCelsius < 30) {
    return "rgba(214, 202, 188, 0.72)";
  }
  if (tempCelsius < 35) {
    return "rgba(212, 194, 176, 0.78)";
  }
  if (tempCelsius >= 40) {
    return "rgba(206, 168, 128, 0.9)";
  }
  return "rgba(206, 176, 142, 0.84)";
}

function fogBlurFromTemp(tempCelsius?: number | null) {
  if (tempCelsius == null || !Number.isFinite(tempCelsius)) {
    return 15.5;
  }
  if (tempCelsius < 30) {
    return 17;
  }
  if (tempCelsius < 35) {
    return 16.2;
  }
  if (tempCelsius >= 40) {
    return 14.2;
  }
  return 15;
}

function fract(value: number) {
  return value - Math.floor(value);
}

function noise(index: number, salt: number) {
  return fract(Math.sin((index + 1) * (12.9898 + salt * 31.415)) * 43758.5453);
}

function flameColor(tint: number) {
  if (tint > 0.72) {
    return "rgba(255, 226, 142, 0.64)";
  }
  if (tint > 0.32) {
    return "rgba(255, 148, 78, 0.58)";
  }
  return "rgba(255, 98, 42, 0.5)";
}

function makeFlameSeeds(scale: number) {
  return Array.from({ length: FLAME_COUNT }, (_, index): FlameSeed => {
    const tint = noise(index, 0.43);
    return {
      alpha: 0.34 + noise(index, 0.18) * 0.36,
      color: flameColor(tint),
      phase: noise(index, 0.21),
      r: (4.6 + noise(index, 0.68) * 7.2) * scale,
      rise: (22 + noise(index, 0.77) * 40) * scale,
      sway: -10 + noise(index, 0.92) * 20,
      xRatio: noise(index, 0.09),
    };
  });
}

function makeWispSeeds(scale: number) {
  return Array.from({ length: WISP_COUNT }, (_, index): WispSeed => ({
    alpha: 0.3 + noise(index, 1.18) * 0.3,
    color:
      noise(index, 1.43) > 0.58
        ? "rgba(255, 220, 156, 0.46)"
        : "rgba(255, 148, 78, 0.4)",
    drift: (-24 + noise(index, 1.92) * 48) * scale,
    phase: noise(index, 1.21),
    rise: (34 + noise(index, 1.77) * 70) * scale,
    stroke: (1.8 + noise(index, 1.31) * 3.4) * scale,
    xRatio: noise(index, 1.09),
  }));
}

function makeSmokeSeeds(scale: number, count: number, density: number) {
  return Array.from({ length: count }, (_, index): SmokeSeed => ({
    alpha: 0.16 + noise(index, 2.03) * 0.18,
    drift: (-34 + noise(index, 2.28) * 68) * scale,
    phase: noise(index, 2.56),
    r: (14 + noise(index, 2.86) * (18 + density * 8)) * scale,
    rise: (26 + noise(index, 2.47) * 52) * scale,
    xRatio: noise(index, 2.67),
  }));
}

function makeEmberSeeds(scale: number) {
  return Array.from({ length: EMBER_COUNT }, (_, index): EmberSeed => ({
    alpha: 0.3 + noise(index, 3.09) * 0.34,
    phase: noise(index, 3.27),
    r: (1.8 + noise(index, 3.5) * 3.2) * scale,
    xRatio: noise(index, 3.73),
  }));
}

function FlameTongue({
  layout,
  phaseOffset,
  progress,
  seed,
}: {
  layout: SharedValue<HeatLayout>;
  phaseOffset: number;
  progress: SharedValue<number>;
  seed: FlameSeed;
}) {
  const p1 = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    const coreSpan = Math.max(16, layout.value.hitRight - layout.value.hitLeft);
    const pad = coreSpan * 0.16;
    const left = layout.value.hitLeft - pad;
    const span = Math.max(16, coreSpan + pad * 2);
    const x = left + seed.xRatio * span;
    const rootWave = Math.sin(life * Math.PI * 2 + seed.phase * 10.4) * 4;
    return vec(x + rootWave, layout.value.topY + 15);
  });
  const p2 = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    const coreSpan = Math.max(16, layout.value.hitRight - layout.value.hitLeft);
    const pad = coreSpan * 0.16;
    const left = layout.value.hitLeft - pad;
    const span = Math.max(16, coreSpan + pad * 2);
    const baseX = left + seed.xRatio * span;
    const wave = Math.sin(progress.value * Math.PI * 1.4 + seed.phase * 12.57);
    const bend = Math.sin(life * life * Math.PI * 5.2 + seed.phase * 7.1) * 18;
    const verticalTravel = Math.max(seed.rise, layout.value.topY + 44);
    return vec(
      baseX + bend + wave * seed.sway * (0.16 + life * 0.84),
      layout.value.topY + 10 - life * verticalTravel,
    );
  });
  const strokeWidth = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    return seed.r * (0.62 - life * 0.26) * layout.value.drive;
  });
  const opacity = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    const edgeFade = Math.min(1, Math.max(0, life / 0.14)) * Math.min(1, Math.max(0, (1 - life) / 0.14));
    const flameFade = Math.sin(Math.PI * Math.max(0, Math.min(1, life)));
    const topFade = Math.min(1, Math.max(0, (0.95 - life) / 0.12));
    return (
      seed.alpha *
      (flameFade * 0.78 + edgeFade * 0.22) *
      0.88 *
      topFade *
      Math.min(1, layout.value.drive) *
      layout.value.active
    );
  });

  return (
    <Line
      color={seed.color}
      p1={p1}
      p2={p2}
      opacity={opacity}
      strokeCap="round"
      strokeWidth={strokeWidth}
    >
      <BlurMask blur={4.1} style="normal" />
    </Line>
  );
}

function SteamWisp({
  layout,
  phaseOffset,
  progress,
  seed,
}: {
  layout: SharedValue<HeatLayout>;
  phaseOffset: number;
  progress: SharedValue<number>;
  seed: WispSeed;
}) {
  const p1 = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    const coreSpan = Math.max(16, layout.value.hitRight - layout.value.hitLeft);
    const pad = coreSpan * 0.16;
    const left = layout.value.hitLeft - pad;
    const span = Math.max(16, coreSpan + pad * 2);
    const baseX = left + seed.xRatio * span;
    const rootWave = Math.sin(life * Math.PI * 2 + seed.phase * 7.1) * 6;
    return vec(baseX + rootWave, layout.value.topY + 13);
  });
  const p2 = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    const coreSpan = Math.max(16, layout.value.hitRight - layout.value.hitLeft);
    const pad = coreSpan * 0.16;
    const left = layout.value.hitLeft - pad;
    const span = Math.max(16, coreSpan + pad * 2);
    const baseX = left + seed.xRatio * span;
    const curl = Math.sin(life * Math.PI * 2.2 + seed.phase * 9) * 15;
    const verticalTravel = Math.max(seed.rise, layout.value.topY + 36);
    return vec(
      baseX + seed.drift * life * 0.9 + curl,
      layout.value.topY + 8 - life * verticalTravel,
    );
  });
  const opacity = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    const edgeFade = Math.min(1, Math.max(0, life / 0.16)) * Math.min(1, Math.max(0, (1 - life) / 0.16));
    const topFade = Math.min(1, Math.max(0, (0.95 - life) / 0.14));
    return (
      seed.alpha *
      edgeFade *
      topFade *
      layout.value.active *
      Math.min(1, layout.value.drive)
    );
  });
  const strokeWidth = useDerivedValue(
    () => seed.stroke * Math.min(1.15, layout.value.drive + 0.18),
  );

  return (
    <Line
      color={seed.color}
      p1={p1}
      p2={p2}
      opacity={opacity}
      strokeCap="round"
      strokeWidth={strokeWidth}
    >
      <BlurMask blur={4.6} style="normal" />
    </Line>
  );
}

function SmokeBlob({
  color,
  layout,
  phaseOffset,
  progress,
  seed,
}: {
  color: string;
  layout: SharedValue<HeatLayout>;
  phaseOffset: number;
  progress: SharedValue<number>;
  seed: SmokeSeed;
}) {
  const cx = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    const coreSpan = Math.max(16, layout.value.hitRight - layout.value.hitLeft);
    const inset = coreSpan * 0.08;
    const left = layout.value.hitLeft + inset;
    const span = Math.max(16, coreSpan - inset * 2);
    const baseX = left + seed.xRatio * span;
    const swayPrimary = Math.sin(life * Math.PI * 2 + seed.phase * 8.4) * 9.5;
    const swaySecondary = Math.sin(life * life * Math.PI * 7.2 + seed.phase * 15.6) * 5.2;
    return baseX + seed.drift * life * 0.55 + swayPrimary + swaySecondary;
  });
  const cy = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    const verticalTravel = Math.max(seed.rise, layout.value.topY + 30);
    return layout.value.topY + 16 - life * verticalTravel;
  });
  const radius = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    return seed.r * (0.78 + life * 0.62);
  });
  const opacity = useDerivedValue(() => {
    const raw = progress.value + seed.phase + phaseOffset;
    const life = raw - Math.floor(raw);
    const coreSpan = Math.max(16, layout.value.hitRight - layout.value.hitLeft);
    const inset = coreSpan * 0.08;
    const left = layout.value.hitLeft + inset;
    const span = Math.max(16, coreSpan - inset * 2);
    const baseX = left + seed.xRatio * span;
    const swayPrimary = Math.sin(life * Math.PI * 2 + seed.phase * 8.4) * 9.5;
    const swaySecondary = Math.sin(life * life * Math.PI * 7.2 + seed.phase * 15.6) * 5.2;
    const x = baseX + seed.drift * life * 0.55 + swayPrimary + swaySecondary;
    const fade = Math.min(1, Math.max(0, life / 0.18)) * Math.min(1, Math.max(0, (1 - life) / 0.18));
    const topFade = Math.min(1, Math.max(0, (0.96 - life) / 0.14));
    const edgeFeather = 0.7 + Math.sin(seed.xRatio * Math.PI) * 0.3;
    const edgePx = 26;
    const leftBoundaryFade = Math.min(1, Math.max(0, (x - edgePx) / edgePx));
    const rightBoundaryFade = Math.min(
      1,
      Math.max(0, (layout.value.w - edgePx - x) / edgePx),
    );
    const boundaryFade = Math.min(leftBoundaryFade, rightBoundaryFade);
    return (
      seed.alpha *
      fade *
      topFade *
      edgeFeather *
      boundaryFade *
      layout.value.active *
      Math.min(1, layout.value.drive)
    );
  });

  return (
    <Circle
      cx={cx}
      cy={cy}
      r={radius}
      color={color}
      opacity={opacity}
    />
  );
}

function RootEmber({
  layout,
  progress,
  seed,
}: {
  layout: SharedValue<HeatLayout>;
  progress: SharedValue<number>;
  seed: EmberSeed;
}) {
  const cx = useDerivedValue(() => {
    const coreSpan = Math.max(16, layout.value.hitRight - layout.value.hitLeft);
    const pad = coreSpan * 0.16;
    const left = layout.value.hitLeft - pad;
    const span = Math.max(16, coreSpan + pad * 2);
    const baseX = left + seed.xRatio * span;
    const wobble = Math.sin(progress.value * Math.PI * 2.3 + seed.phase * 10.1) * 2.4;
    return baseX + wobble;
  });
  const cy = useDerivedValue(() => {
    const bob = Math.sin(progress.value * Math.PI * 2.1 + seed.phase * 9.6) * 1.6;
    return layout.value.topY + 14 + bob;
  });
  const radius = useDerivedValue(
    () => seed.r * (0.86 + Math.sin(progress.value * Math.PI * 2 + seed.phase * 7.8) * 0.16),
  );
  const opacity = useDerivedValue(() => {
    const flicker = 0.68 + Math.sin(progress.value * Math.PI * 2.2 + seed.phase * 8.2) * 0.32;
    return seed.alpha * flicker * layout.value.active * Math.min(1, layout.value.drive);
  });

  return (
    <Circle
      cx={cx}
      cy={cy}
      r={radius}
      color="rgba(255, 188, 118, 1)"
      opacity={opacity}
    />
  );
}

const AqiMetricHeatSkiaInner = memo(function AqiMetricHeatSkiaInner({
  active,
  digitHitRect,
  height,
  tempCelsius,
  width,
}: HeatProps) {
  const drive = heatDrive(tempCelsius);
  const fogDensity = fogDensityFromTemp(tempCelsius);
  const fogColor = fogColorFromTemp(tempCelsius);
  const fogBlur = fogBlurFromTemp(tempCelsius);
  const hasDigitBounds = Boolean(digitHitRect && digitHitRect.width > 4);
  const baselineY = hasDigitBounds
    ? digitHitRect!.y + digitHitRect!.height * 0.86
    : Math.max(28, height - FALLBACK_DIGIT_HEIGHT * 0.16);
  const topY = hasDigitBounds
    ? digitHitRect!.y + digitHitRect!.height * 0.1
    : Math.max(0, baselineY - 96);
  const hitLeft = hasDigitBounds ? digitHitRect!.x : 0;
  const hitRight = hasDigitBounds ? digitHitRect!.x + digitHitRect!.width : width;
  const scale = Math.max(0.88, Math.min(1.24, width / 260));
  const smokeCount = Math.round(BASE_SMOKE_COUNT + fogDensity * 8);

  const progress = useSharedValue(0);
  const layout = useSharedValue<HeatLayout>({
    active: active && drive > 0 ? 1 : 0,
    baselineY,
    drive,
    hitLeft,
    hitRight,
    topY,
    w: width,
  });

  useEffect(() => {
    layout.value = {
      active: active && drive > 0 && width >= 8 ? 1 : 0,
      baselineY,
      drive,
      hitLeft,
      hitRight,
      topY,
      w: width,
    };
  }, [active, baselineY, drive, hitLeft, hitRight, layout, topY, width]);

  useEffect(() => {
    if (!active || drive <= 0 || width < 8) {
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
  }, [active, drive, progress, width]);

  const flameSeeds = useMemo(() => makeFlameSeeds(scale), [scale]);
  const wispSeeds = useMemo(() => makeWispSeeds(scale), [scale]);
  const smokeSeeds = useMemo(
    () => makeSmokeSeeds(scale, smokeCount, fogDensity),
    [fogDensity, scale, smokeCount],
  );
  const emberSeeds = useMemo(() => makeEmberSeeds(scale), [scale]);

  if (width < 8 || height < 8 || drive <= 0) {
    return null;
  }

  return (
    <Canvas pointerEvents="none" style={styles.canvas}>
      <Group
        blendMode="softLight"
        opacity={Math.max(0.58, Math.min(0.94, 0.66 + (fogDensity - 0.9) * 0.28))}
      >
        <BlurMask blur={fogBlur} style="normal" />
        {LOOP_TILES.map((offset) =>
          smokeSeeds.map((seed, index) => (
            <SmokeBlob
              color={fogColor}
              key={`smoke-${offset}-${index}`}
              layout={layout}
              phaseOffset={offset}
              progress={progress}
              seed={seed}
            />
          )),
        )}
      </Group>
      <Group blendMode="screen" opacity={0}>
        {LOOP_TILES.map((offset) =>
          wispSeeds.map((seed, index) => (
            <SteamWisp
              key={`wisp-${offset}-${index}`}
              layout={layout}
              phaseOffset={offset}
              progress={progress}
              seed={seed}
            />
          )),
        )}
      </Group>
      <Group blendMode="screen" opacity={0}>
        {LOOP_TILES.map((offset) =>
          flameSeeds.map((seed, index) => (
            <FlameTongue
              key={`flame-${offset}-${index}`}
              layout={layout}
              phaseOffset={offset}
              progress={progress}
              seed={seed}
            />
          )),
        )}
      </Group>
      <Group blendMode="screen" opacity={0}>
        <BlurMask blur={5.2} style="normal" />
        {emberSeeds.map((seed, index) => (
          <RootEmber
            key={`ember-${index}`}
            layout={layout}
            progress={progress}
            seed={seed}
          />
        ))}
      </Group>
    </Canvas>
  );
});

export const AqiMetricHeatSkia = memo(function AqiMetricHeatSkia(
  props: HeatProps,
) {
  if (Platform.OS === "web" || !props.active || props.width < 8) {
    return null;
  }

  return (
    <View pointerEvents="none" style={styles.fill}>
      <AqiMetricHeatSkiaInner {...props} />
    </View>
  );
});

const styles = StyleSheet.create({
  canvas: {
    flex: 1,
  },
  fill: {
    ...StyleSheet.absoluteFillObject,
  },
});
