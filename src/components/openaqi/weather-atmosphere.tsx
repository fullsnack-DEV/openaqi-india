import {
    BlurMask,
    Canvas,
    Circle,
    Group,
    Line,
    multiply4,
    rotateZ,
    translate,
    vec,
} from "@shopify/react-native-skia";
import { Fragment, memo, useEffect, useMemo } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import Animated, {
    Easing,
    useAnimatedStyle,
    useDerivedValue,
    useSharedValue,
    withRepeat,
    withTiming,
} from "react-native-reanimated";

import {
    ATMOSPHERE_RAIN_ANGLE_RAD,
    ATMOSPHERE_RAIN_MS,
    ATMOSPHERE_RAIN_PIVOT_Y_FRAC,
} from "./rain-atmosphere-constants";
import { useRainAtmosphereSync } from "./rain-atmosphere-context";

import { WeatherCondition } from "@/domain/types";

type LayerProps = {
  width: number;
  height: number;
};

type RainLayerProps = LayerProps & {
  scroll: SharedValue<number>;
};

type RainStreak = {
  x: number;
  y: number;
  len: number;
  wind: number;
  sw: number;
  head: number;
  alpha: number;
};

/** Rain streak field — denser + brighter than before; still screen-blended. */
function buildRainStreaks(width: number, height: number): RainStreak[] {
  const list: RainStreak[] = [];
  let s = 2166136261 >>> 0;
  const rnd = () => {
    s = Math.imul(s ^ (s >>> 15), s | 1);
    s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
    return (s >>> 0) / 4294967296;
  };
  const areaCap = Math.floor((width * height) / 7800);
  const n = Math.min(104, Math.max(52, areaCap));
  for (let i = 0; i < n; i += 1) {
    const x = rnd() * width;
    const y = rnd() * height;
    const len = 10 + rnd() * 18;
    const wind = -0.9 + rnd() * 1.8;
    const sw = 0.88 + rnd() * 0.78;
    const head = rnd() * 0.2;
    const alpha = 0.13 + rnd() * 0.17;
    list.push({ x, y, len, wind, sw, head, alpha });
  }
  return list;
}

/** Rain: Skia `Line` + Reanimated `SharedValue` on matrix (UI thread). See https://shopify.github.io/react-native-skia/docs/animations/animations/ */
const RainLayer = memo(function RainLayer({
  width,
  height,
  scroll,
}: RainLayerProps) {
  const rainMatrix = useDerivedValue(() =>
    multiply4(
      rotateZ(ATMOSPHERE_RAIN_ANGLE_RAD, {
        x: width * 0.5,
        y: height * ATMOSPHERE_RAIN_PIVOT_Y_FRAC,
      }),
      translate(0, scroll.value),
    ),
  );

  const streaks = useMemo(
    () => buildRainStreaks(width, height),
    [width, height],
  );

  if (width < 32 || height < 32) {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width, height }]}
    >
      <Canvas style={{ width, height, flex: 1 }} pointerEvents="none">
        <Group matrix={rainMatrix} blendMode="screen" opacity={0.52}>
          {streaks.map((d, i) => {
            const x1 = d.x + d.wind * d.head;
            const y1 = d.y + d.len * d.head;
            const x2 = d.x + d.wind;
            const y2 = d.y + d.len;
            const halo = `rgba(190, 218, 245, ${d.alpha * 0.45})`;
            const core = `rgba(236, 246, 255, ${d.alpha})`;
            return (
              <Fragment key={`s-${i}`}>
                <Line
                  p1={vec(x1, y1)}
                  p2={vec(x2, y2)}
                  style="stroke"
                  strokeWidth={d.sw * 2.2}
                  color={halo}
                  strokeCap="round"
                />
                <Line
                  p1={vec(x1, y1)}
                  p2={vec(x2, y2)}
                  style="stroke"
                  strokeWidth={d.sw}
                  color={core}
                  strokeCap="round"
                />
                <Line
                  p1={vec(x1, y1 - height)}
                  p2={vec(x2, y2 - height)}
                  style="stroke"
                  strokeWidth={d.sw * 2.2}
                  color={halo}
                  strokeCap="round"
                />
                <Line
                  p1={vec(x1, y1 - height)}
                  p2={vec(x2, y2 - height)}
                  style="stroke"
                  strokeWidth={d.sw}
                  color={core}
                  strokeCap="round"
                />
              </Fragment>
            );
          })}
        </Group>
      </Canvas>
    </View>
  );
});

/** Slower than rain — reads as drifting flakes, not streaks. */
const SNOW_MS = 4400;

type SnowFlake = {
  x: number;
  y: number;
  r: number;
  alpha: number;
};

function buildSnowflakes(width: number, height: number): SnowFlake[] {
  const list: SnowFlake[] = [];
  let s = 975246823 >>> 0;
  const rnd = () => {
    s = Math.imul(s ^ (s >>> 15), s | 1);
    s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
    return (s >>> 0) / 4294967296;
  };
  const areaCap = Math.floor((width * height) / 9000);
  const n = Math.min(96, Math.max(48, areaCap));
  for (let i = 0; i < n; i += 1) {
    const x = rnd() * width;
    const y = rnd() * height;
    const r = 1.1 + rnd() * 3.2;
    const alpha = 0.12 + rnd() * 0.38;
    list.push({ x, y, r, alpha });
  }
  return list;
}

/** Soft circles drifting downward with light shear (winter sky). */
const SnowLayer = memo(function SnowLayer({ width, height }: LayerProps) {
  const scroll = useSharedValue(0);

  useEffect(() => {
    scroll.value = 0;
    scroll.value = withRepeat(
      withTiming(height, { duration: SNOW_MS, easing: Easing.linear }),
      -1,
      false,
    );
  }, [height, scroll]);

  const snowMatrix = useDerivedValue(() =>
    multiply4(
      rotateZ(-0.055, { x: width * 0.5, y: height * 0.28 }),
      translate(0, scroll.value),
    ),
  );

  const flakes = useMemo(
    () => buildSnowflakes(width, height),
    [width, height],
  );

  if (width < 32 || height < 32) {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width, height }]}
    >
      <Canvas style={{ width, height, flex: 1 }} pointerEvents="none">
        <Group matrix={snowMatrix} blendMode="screen" opacity={0.42}>
          {flakes.map((f, i) => {
            const core = `rgba(250, 252, 255, ${f.alpha})`;
            const rim = `rgba(230, 240, 255, ${f.alpha * 0.35})`;
            return (
              <Fragment key={`sn-${i}`}>
                <Circle
                  cx={f.x}
                  cy={f.y}
                  r={f.r * 1.8}
                  color={rim}
                  opacity={1}
                />
                <Circle cx={f.x} cy={f.y} r={f.r} color={core} opacity={1} />
                <Circle
                  cx={f.x}
                  cy={f.y - height}
                  r={f.r * 1.8}
                  color={rim}
                  opacity={1}
                />
                <Circle
                  cx={f.x}
                  cy={f.y - height}
                  r={f.r}
                  color={core}
                  opacity={1}
                />
              </Fragment>
            );
          })}
        </Group>
      </Canvas>
    </View>
  );
});

type StarDot = {
  x: number;
  y: number;
  r: number;
  alpha: number;
  warm: boolean;
  /** Brighter mag — gets spikes + wider bloom */
  prominent: boolean;
};

function buildNightStars(width: number, height: number): StarDot[] {
  const list: StarDot[] = [];
  let s = 1402374713 >>> 0;
  const rnd = () => {
    s = Math.imul(s ^ (s >>> 15), s | 1);
    s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
    return (s >>> 0) / 4294967296;
  };
  const skyTop = height * 0.66;
  const yStart = height * 0.02;
  /** Dense micro-field: lots of tiny dots, occasional brighter pin (still understated halos). */
  const n = Math.min(240, Math.max(120, Math.floor((width * skyTop) / 1050)));
  for (let i = 0; i < n; i += 1) {
    const x = rnd() * width;
    const y = yStart + rnd() * skyTop;
    const warm = rnd() > 0.9;
    const prominent = rnd() > 0.955;
    const r = prominent
      ? 0.92 + rnd() * 0.62
      : 0.22 + rnd() * 0.48;
    const alpha = prominent
      ? 0.26 + rnd() * 0.22
      : 0.11 + rnd() * 0.2;
    list.push({ x, y, r, alpha, warm, prominent });
  }
  return list;
}

/** Soft outer tint — minimal bloom; opacity driven by parent Group. */
function StarHaloRings({
  x,
  y,
  r,
  alpha,
  warm,
  prominent,
}: {
  x: number;
  y: number;
  r: number;
  alpha: number;
  warm: boolean;
  prominent: boolean;
}) {
  const coolGlow = [210, 228, 255] as const;
  const warmGlow = [255, 218, 190] as const;
  const base = warm ? warmGlow : coolGlow;

  const scales = prominent ? [4.2, 2.6] : [3.2, 1.85];
  const strengths = prominent ? [0.028, 0.052] : [0.038, 0.068];

  return (
    <>
      {scales.map((scale, idx) => {
        const a = alpha * strengths[idx];
        const rr = r * scale;
        const c = `rgba(${base[0]},${base[1]},${base[2]},${Math.min(1, a)})`;
        return (
          <Circle key={`halo-${idx}`} cx={x} cy={y} r={rr} color={c} opacity={1} />
        );
      })}
    </>
  );
}

/** Pin-point cores — subtle brightness pulse only on rare larger dots. */
function StarCoreRings({
  x,
  y,
  r,
  alpha,
  warm,
  prominent,
}: {
  x: number;
  y: number;
  r: number;
  alpha: number;
  warm: boolean;
  prominent: boolean;
}) {
  const coolGlow = [218, 232, 255] as const;
  const warmGlow = [255, 236, 216] as const;
  const base = warm ? warmGlow : coolGlow;

  const scales = prominent ? [1.22, 1] : [1.08];
  const strengths = prominent ? [0.42, 0.95] : [0.78];

  return (
    <>
      {scales.map((scale, idx) => {
        const a = alpha * strengths[idx];
        const rr = r * scale;
        const c = `rgba(${base[0]},${base[1]},${base[2]},${Math.min(1, a)})`;
        return (
          <Circle key={`core-${idx}`} cx={x} cy={y} r={rr} color={c} opacity={1} />
        );
      })}
      {prominent ? (
        <Circle
          cx={x}
          cy={y}
          r={Math.max(0.28, r * 0.14)}
          color={`rgba(255, 255, 252, ${Math.min(1, alpha * 0.65)})`}
          opacity={1}
        />
      ) : null}
    </>
  );
}

/** Very subtle cross on the few larger stars — short arms, low alpha. */
function StarSpikes({
  x,
  y,
  r,
  alpha,
  warm,
}: {
  x: number;
  y: number;
  r: number;
  alpha: number;
  warm: boolean;
}) {
  const arm = r * (3.2 + alpha * 2.4);
  const spikeA = alpha * 0.11;
  const dust = warm ? `rgba(255, 235, 218, ${spikeA})` : `rgba(235, 242, 255, ${spikeA})`;
  const thin = Math.max(0.22, Math.min(0.38, r * 0.16));

  return (
    <>
      <Line
        p1={vec(x - arm, y)}
        p2={vec(x + arm, y)}
        style="stroke"
        strokeWidth={thin}
        color={dust}
        strokeCap="round"
        opacity={1}
      />
      <Line
        p1={vec(x, y - arm)}
        p2={vec(x, y + arm)}
        style="stroke"
        strokeWidth={thin}
        color={dust}
        strokeCap="round"
        opacity={1}
      />
    </>
  );
}

/**
 * Night sky: layered bloom per star + spikes on bright ones; `screen` reads on teal rain nights.
 */
export const NightStarsLayer = memo(function NightStarsLayer() {
  const { width, height } = useWindowDimensions();
  const haloTw = useSharedValue(0);
  const coreTw = useSharedValue(0);

  useEffect(() => {
    haloTw.value = withRepeat(
      withTiming(1, {
        duration: 8200,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
    coreTw.value = withRepeat(
      withTiming(1, {
        duration: 1680,
        easing: Easing.inOut(Easing.sin),
      }),
      -1,
      true,
    );
  }, [coreTw, haloTw]);

  const stars = useMemo(
    () => buildNightStars(width, height),
    [width, height],
  );

  /** Halo — light veil; still calmer than the old heavy bloom. */
  const haloOpacity = useDerivedValue(() => 0.1 + 0.2 * haloTw.value);
  /** Core — most stars read as small bright points. */
  const coreOpacity = useDerivedValue(() => 0.78 + 0.2 * coreTw.value);

  if (Platform.OS === "web" || width < 32 || height < 32) {
    return null;
  }

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { width, height }]}>
      <Canvas style={{ flex: 1, width, height }} pointerEvents="none">
        <Group blendMode="screen" opacity={haloOpacity}>
          {stars.map((st, i) => (
            <StarHaloRings
              key={`star-halo-${i}`}
              alpha={st.alpha}
              prominent={st.prominent}
              r={st.r}
              warm={st.warm}
              x={st.x}
              y={st.y}
            />
          ))}
        </Group>
        <Group blendMode="screen" opacity={coreOpacity}>
          {stars.map((st, i) => (
            <StarCoreRings
              key={`star-core-${i}`}
              alpha={st.alpha}
              prominent={st.prominent}
              r={st.r}
              warm={st.warm}
              x={st.x}
              y={st.y}
            />
          ))}
          {stars
            .filter((s) => s.prominent)
            .map((st, i) => (
              <StarSpikes
                key={`star-spike-${i}`}
                alpha={st.alpha}
                r={st.r}
                warm={st.warm}
                x={st.x}
                y={st.y}
              />
            ))}
        </Group>
      </Canvas>
    </View>
  );
});

/**
 * Drive ~0.26–1.32: ramps with each °C from 35→40, stronger again above 40 (capped).
 * Feeds alpha, travel, and motion speed so hotter air reads busier.
 */
function heatShimmerDriveFromTemp(
  tempCelsius: number | null | undefined,
): number {
  if (tempCelsius == null || !Number.isFinite(tempCelsius)) {
    return 0.4;
  }
  const t = tempCelsius;
  if (t < 35) {
    return 0.26 + Math.max(0, Math.min(1, (t - 22) / 13)) * 0.16;
  }
  if (t <= 40) {
    return 0.42 + ((t - 35) / 5) * 0.52;
  }
  return Math.min(1.32, 0.94 + ((t - 40) / 5) * 0.22);
}

type HeatBubble = {
  cx: number;
  cy: number;
  r: number;
  color: string;
  opacity: number;
};

function buildHeatBubbles(
  width: number,
  height: number,
  count: number,
): HeatBubble[] {
  const list: HeatBubble[] = [];
  let s = 2166136261 >>> 0;
  const rnd = () => {
    s = Math.imul(s ^ (s >>> 15), s | 1);
    s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
    return (s >>> 0) / 4294967296;
  };
  const margin = width * 0.02;
  for (let i = 0; i < count; i += 1) {
    const cx = margin + rnd() * Math.max(width - margin * 2, 8);
    const cy = height * (0.28 + rnd() * 0.72);
    const r = 32 + rnd() * (78 + (i % 5) * 6);
    const warm = rnd();
    const color =
      warm > 0.55
        ? "rgba(255, 98, 42, 0.97)"
        : warm > 0.28
          ? "rgba(255, 148, 78, 0.94)"
          : "rgba(255, 210, 140, 0.9)";
    list.push({
      cx,
      cy,
      r,
      color,
      opacity: 0.11 + rnd() * 0.1,
    });
  }
  return list;
}

/**
 * Skia-only heat: soft blurred circles rising (no rectangular gradient band).
 * BlurMask merges edges; vertical-only motion, slow drift, tiled Y like rain.
 */
export const HeatMovingGradient = memo(function HeatMovingGradient({
  tempCelsius,
}: {
  tempCelsius?: number | null;
}) {
  const { width, height } = useWindowDimensions();
  const scroll = useSharedValue(0);

  const drive = useMemo(
    () => heatShimmerDriveFromTemp(tempCelsius),
    [tempCelsius],
  );

  const bubbleCount = useMemo(
    () => Math.round(11 + Math.min(drive, 1.25) * 9),
    [drive],
  );

  /** Full-height drift; kept slow — hotter temps shorten modestly, never “rushing upward”. */
  const duration = useMemo(() => {
    const d = Math.round(28000 - Math.min(drive, 1.25) * 9000);
    return Math.max(17000, Math.min(32000, d));
  }, [drive]);

  const blurSigma = useMemo(
    () => Math.round(14 + Math.min(drive, 1.2) * 12),
    [drive],
  );

  const layerOpacity = Math.min(0.82, 0.38 + Math.min(drive, 1.15) * 0.32);

  const bubbles = useMemo(
    () => buildHeatBubbles(width, height, bubbleCount),
    [width, height, bubbleCount],
  );

  useEffect(() => {
    scroll.value = 0;
    scroll.value = withRepeat(
      withTiming(-height, {
        duration,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
  }, [duration, height, scroll]);

  const bubbleMatrix = useDerivedValue(() => translate(0, scroll.value));

  if (width < 32 || height < 32) {
    return null;
  }

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { width, height }]}
    >
      <Canvas style={{ width, height, flex: 1 }} pointerEvents="none">
        <Group matrix={bubbleMatrix} blendMode="screen" opacity={layerOpacity}>
          <BlurMask blur={blurSigma} style="normal" />
          {bubbles.map((b, i) => (
            <Fragment key={`hb-${i}`}>
              <Circle
                cx={b.cx}
                cy={b.cy}
                r={b.r}
                color={b.color}
                opacity={b.opacity}
              />
              <Circle
                cx={b.cx}
                cy={b.cy + height}
                r={b.r}
                color={b.color}
                opacity={b.opacity}
              />
            </Fragment>
          ))}
        </Group>
      </Canvas>
    </View>
  );
});

export const WeatherAtmosphere = memo(function WeatherAtmosphere({
  condition,
}: {
  condition: WeatherCondition;
}) {
  const { width, height } = useWindowDimensions();
  const rainSync = useRainAtmosphereSync();
  const fallbackScroll = useSharedValue(0);

  useEffect(() => {
    if (condition !== "rain" || rainSync) {
      return;
    }
    fallbackScroll.value = 0;
    fallbackScroll.value = withRepeat(
      withTiming(height, {
        duration: ATMOSPHERE_RAIN_MS,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
  }, [condition, fallbackScroll, height, rainSync]);

  if (Platform.OS === "web") {
    return null;
  }

  if (condition === "rain") {
    const scroll = rainSync?.scroll ?? fallbackScroll;
    return <RainLayer scroll={scroll} width={width} height={height} />;
  }

  if (condition === "snow") {
    return <SnowLayer width={width} height={height} />;
  }

  return null;
});
