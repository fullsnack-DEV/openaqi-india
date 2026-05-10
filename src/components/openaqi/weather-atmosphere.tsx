import {
    BlurMask,
    Canvas,
    Circle,
    Group,
    Line,
    LinearGradient,
    Path,
    Rect,
    Skia,
    multiply4,
    rotateZ,
    translate,
    vec,
} from "@shopify/react-native-skia";
import * as Haptics from "expo-haptics";
import { Fragment, memo, useCallback, useEffect, useMemo } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import type { SharedValue } from "react-native-reanimated";
import {
    cancelAnimation,
    Easing,
    runOnJS,
    useAnimatedReaction,
    useDerivedValue,
    useSharedValue,
    withRepeat,
    withSequence,
    withTiming,
} from "react-native-reanimated";

import {
    ATMOSPHERE_RAIN_ANGLE_RAD,
    ATMOSPHERE_RAIN_MS,
    ATMOSPHERE_RAIN_PIVOT_Y_FRAC,
} from "./rain-atmosphere-constants";
import { useRainAtmosphereSync } from "./rain-atmosphere-context";

import { WeatherCondition } from "@/domain/types";

/** Peak opacity in [t0,t1] with optional secondary flicker. Worklet-safe. */
function flashPeak(t: number, t0: number, t1: number, peak: number): number {
  "worklet";
  if (t < t0 || t > t1) {
    return 0;
  }
  const mid = (t0 + t1) * 0.5;
  const half = (t1 - t0) * 0.5;
  const u = 1 - Math.abs(t - mid) / half;
  return Math.max(0, u) * peak;
}

/** Triangular fade window for bolt / branch visibility. */
function boltWindow(t: number, a: number, b: number, peak: number): number {
  "worklet";
  if (t < a || t > b) {
    return 0;
  }
  const mid = (a + b) * 0.5;
  const half = (b - a) * 0.5;
  const u = 1 - Math.abs(t - mid) / half;
  return Math.max(0, u) * peak;
}

type LayerProps = {
  width: number;
  height: number;
};

type RainLayerProps = LayerProps & {
  scroll: SharedValue<number>;
  /** 1 = baseline streak brightness */
  visualWeight?: number;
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
  visualWeight = 1,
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
        <Group
          matrix={rainMatrix}
          blendMode="screen"
          opacity={Math.min(1.15, 0.52 * visualWeight)}
        >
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

type CloudCluster = {
  cx: number;
  cy: number;
  puffBias: number;
  rimLift: number;
  scale: number;
  shadeBias: number;
  capSpread: number;
  underTaper: number;
  flankShift: number;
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

function buildCloudClusters(
  width: number,
  height: number,
  densityBoost: number = 1,
  /** Higher floor when Lightning preview wants a packed deck (still capped at 8). */
  minMasses: number = 4,
) {
  const list: CloudCluster[] = [];
  let s = 320315767 >>> 0;
  const rnd = () => {
    s = Math.imul(s ^ (s >>> 15), s | 1);
    s ^= s + Math.imul(s ^ (s >>> 7), s | 61);
    return (s >>> 0) / 4294967296;
  };
  const count = Math.min(
    8,
    Math.max(
      minMasses,
      Math.round(Math.floor(width / 180) * Math.max(0.82, densityBoost)),
    ),
  );
  const slots = 14;
  const occupied = new Set<number>();
  const primaryGap = 2 + Math.floor(rnd() * 10);
  const reservedGaps = new Set<number>([
    (primaryGap - 1 + slots) % slots,
    primaryGap % slots,
    (primaryGap + 1) % slots,
    (primaryGap + 6) % slots,
  ]);
  let guard = 0;
  while (list.length < count && guard < 80) {
    guard += 1;
    const slot = Math.floor(rnd() * slots);
    if (reservedGaps.has(slot)) {
      continue;
    }
    if (occupied.has(slot)) {
      continue;
    }
    // Keep a little breathing room between neighboring cloud masses.
    if (occupied.has((slot - 1 + slots) % slots) || occupied.has((slot + 1) % slots)) {
      continue;
    }
    const slotCenter = (slot + 0.5) / slots;
    const jitter = (rnd() - 0.5) * (1 / slots) * 0.54;
    occupied.add(slot);
    list.push({
      cx: (slotCenter + jitter) * width,
      cy: height * (0.05 + rnd() * 0.23),
      puffBias: -18 + rnd() * 36,
      rimLift: -10 + rnd() * 18,
      scale: 0.84 + rnd() * 0.42,
      shadeBias: 0.7 + rnd() * 0.6,
      capSpread: 0.82 + rnd() * 0.48,
      underTaper: 0.8 + rnd() * 0.34,
      flankShift: -14 + rnd() * 28,
    });
  }
  return list;
}

const INTRACLOUD_FLASH_SLOTS = 8;

/** Stable RNG for bolt geometry per cluster (stable across frames). */
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = Math.imul(a ^ (a >>> 15), a | 1);
    a ^= a + Math.imul(a ^ (a >>> 7), a | 61);
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
}

/** Linear sheet streak — bright thin core across width (not round). */
const INTRACLOUD_STREAK_GRADIENT_POS = [0, 0.5, 1];

type IntracloudGlowPod = {
  cx: number;
  cy: number;
  w: number;
  h: number;
  angleRad: number;
  gradStart: ReturnType<typeof vec>;
  gradEnd: ReturnType<typeof vec>;
  colors: string[];
};

/**
 * Elongated rectangular glow — random thin ↔ thick, slight tilt (sheet lightning).
 * Gradient runs across the narrow axis so the bright band is a line, not a disc.
 */
function buildIntracloudGlowStreak(
  anchorX: number,
  anchorY: number,
  scale: number,
  rnd: () => number,
  dramaticStorm: boolean,
  intenseLightning: boolean,
): IntracloudGlowPod {
  const thickMul = intenseLightning ? 1.12 : 1;
  const tMin = 3.5;
  const tMax = intenseLightning ? 32 : 28;
  const thickness = (tMin + rnd() * (tMax - tMin)) * scale * thickMul;

  const lenMin = 36;
  const lenMax = intenseLightning ? 124 : 102;
  const length = (lenMin + rnd() * (lenMax - lenMin)) * scale;

  const horizontal = rnd() > 0.4;
  const w = horizontal ? length : thickness;
  const h = horizontal ? thickness : length;

  const angleRad = horizontal
    ? (rnd() - 0.5) * 0.9
    : -Math.PI / 2 + (rnd() - 0.5) * 1;

  const cx = anchorX;
  const cy = anchorY;

  const verticalLong = h >= w;
  const gradStart = verticalLong
    ? vec(cx - w / 2, cy)
    : vec(cx, cy - h / 2);
  const gradEnd = verticalLong
    ? vec(cx + w / 2, cy)
    : vec(cx, cy + h / 2);

  const colors = intenseLightning
    ? [
        "rgba(195,228,255,0)",
        "rgba(255,255,252,0.88)",
        "rgba(195,228,255,0)",
      ]
    : dramaticStorm
      ? [
          "rgba(188,218,252,0)",
          "rgba(255,252,248,0.72)",
          "rgba(188,218,252,0)",
        ]
      : [
          "rgba(175,205,248,0)",
          "rgba(248,252,255,0.58)",
          "rgba(175,205,248,0)",
        ];

  return {
    cx,
    cy,
    w,
    h,
    angleRad,
    gradStart,
    gradEnd,
    colors,
  };
}

/**
 * Tiny irregular glow patches inside each cloud mass — elongated streaks
 * (thin/thick), never circular.
 */
function buildIntracloudGlowPods(
  c: CloudCluster,
  clusterIndex: number,
  dramaticStorm: boolean,
  intenseLightning: boolean,
): IntracloudGlowPod[] {
  const rnd = mulberry32(
    (clusterIndex + 1) * 978689101 + Math.round(c.cx * 0.01),
  );
  const scale = c.scale;
  const storm = dramaticStorm;
  const anchorX = c.cx + c.puffBias * 0.07 * scale;
  const anchorY = c.cy + (14 + rnd() * 12) * scale;

  const pods: IntracloudGlowPod[] = [];
  const nPods = intenseLightning
    ? 3 + (rnd() > 0.55 ? 1 : 0)
    : 1 + (rnd() > 0.52 ? 1 : 0);

  for (let p = 0; p < nPods; p += 1) {
    const spread = p === 0 ? 0.55 : 1;
    const ox = ((rnd() - 0.5) * 28 + (p - 1) * 14) * scale * spread;
    const oy = ((rnd() - 0.5) * 20 - p * 6 * rnd()) * scale;
    pods.push(
      buildIntracloudGlowStreak(
        anchorX + ox,
        anchorY + oy,
        scale,
        rnd,
        storm,
        intenseLightning,
      ),
    );
  }

  return pods;
}

type IntracloudClusterTilesProps = {
  tile: number;
  pods: IntracloudGlowPod[];
  flashSv: SharedValue<number>;
};

/** Bridges Reanimated → Skia opacity so flashes repaint reliably. */
function IntracloudClusterTiles({
  tile,
  pods,
  flashSv,
}: IntracloudClusterTilesProps) {
  const opacity = useDerivedValue(() => flashSv.value);
  return (
    <Group matrix={translate(tile, 0)} opacity={opacity}>
      {pods.map((pod, pi) => (
        <Group
          key={`icp-${pi}`}
          matrix={rotateZ(pod.angleRad, { x: pod.cx, y: pod.cy })}
        >
          <Rect
            height={pod.h}
            width={pod.w}
            x={pod.cx - pod.w / 2}
            y={pod.cy - pod.h / 2}
          >
            <LinearGradient
              colors={pod.colors}
              end={pod.gradEnd}
              positions={INTRACLOUD_STREAK_GRADIENT_POS}
              start={pod.gradStart}
            />
          </Rect>
        </Group>
      ))}
    </Group>
  );
}

const CLOUD_SMOKE_MS = 9_000;

export const CloudSmokeLayer = memo(function CloudSmokeLayer({
  darkMode,
  overcastDay,
  densityBoost,
  heavyOvercast,
  deckTint,
  intracloudLightning,
  intracloudFlashStrength = "full",
  dramaticStorm,
}: {
  darkMode?: boolean;
  overcastDay?: boolean;
  densityBoost?: number;
  heavyOvercast?: boolean;
  /** Deeper ink for Cloudy Dark / Cloudy+ daytime previews. */
  deckTint?: "normal" | "deep";
  /**
   * Diffuse sheet lightning inside the cloud mass (drifts with the same matrix as smoke).
   * Use for haze / overcast; omit when full thunder strikes are already shown.
   */
  intracloudLightning?: boolean;
  /** `subtle` = dimmer, less frequent flashes (e.g. Thunder preview without fork lightning). */
  intracloudFlashStrength?: "full" | "subtle";
  /** Reference thunderstorm: navy masses, stronger sheet pulses, focal glow lower-center. */
  dramaticStorm?: boolean;
}) {
  const { width, height } = useWindowDimensions();
  const drift = useSharedValue(0);
  const travel = width;

  const icFlash0 = useSharedValue(0);
  const icFlash1 = useSharedValue(0);
  const icFlash2 = useSharedValue(0);
  const icFlash3 = useSharedValue(0);
  const icFlash4 = useSharedValue(0);
  const icFlash5 = useSharedValue(0);
  const icFlash6 = useSharedValue(0);
  const icFlash7 = useSharedValue(0);
  const icFlash = [
    icFlash0,
    icFlash1,
    icFlash2,
    icFlash3,
    icFlash4,
    icFlash5,
    icFlash6,
    icFlash7,
  ];

  const flashTier = intracloudLightning
    ? intracloudFlashStrength
    : "off";
  const intenseIntracloudPods = flashTier === "full";

  const clusters = useMemo(
    () =>
      buildCloudClusters(
        width,
        height,
        densityBoost ?? 1,
        intracloudLightning ? (intenseIntracloudPods ? 6 : 5) : 4,
      ),
    [width, height, densityBoost, intracloudLightning, intenseIntracloudPods],
  );
  const tileOffsets = useMemo(() => [-travel, 0, travel], [travel]);

  const intracloudPods = useMemo(
    () =>
      clusters.map((c, i) =>
        buildIntracloudGlowPods(
          c,
          i,
          Boolean(dramaticStorm),
          intenseIntracloudPods,
        ),
      ),
    [clusters, dramaticStorm, intenseIntracloudPods],
  );

  useEffect(() => {
    drift.value = 0;
    drift.value = withRepeat(
      withTiming(travel, {
        duration: CLOUD_SMOKE_MS,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
  }, [drift, travel]);

  useEffect(() => {
    if (!intracloudLightning) {
      icFlash.forEach((sv) => {
        cancelAnimation(sv);
        sv.value = 0;
      });
      return;
    }
    let cancelled = false;
    const timeouts: ReturnType<typeof setTimeout>[] = [];

    const schedulePulse = (slot: number, delayMs: number) => {
      const id = setTimeout(() => {
        if (cancelled) {
          return;
        }
        const sv = icFlash[slot];
        const full = flashTier === "full";
        const subtle = flashTier === "subtle";
        let peak: number;
        let d1: number;
        let d2: number;
        let d3: number;
        let d4: number;
        let pause: number;
        if (full) {
          peak = 0.78 + Math.random() * 0.2;
          d1 = 14 + Math.random() * 18;
          d2 = 18 + Math.random() * 32;
          d3 = 22 + Math.random() * 28;
          d4 = 85 + Math.random() * 140;
          pause = 90 + Math.random() * 2400;
        } else if (subtle) {
          peak = 0.18 + Math.random() * 0.14;
          d1 = 18 + Math.random() * 16;
          d2 = 22 + Math.random() * 26;
          d3 = 30 + Math.random() * 38;
          d4 = 140 + Math.random() * 220;
          pause = 900 + Math.random() * 7200;
        } else {
          peak = dramaticStorm
            ? 0.62 + Math.random() * 0.36
            : 0.45 + Math.random() * 0.4;
          d1 = 18 + Math.random() * 22;
          d2 = 22 + Math.random() * 42;
          d3 = 26 + Math.random() * 34;
          d4 = 95 + Math.random() * 175;
          pause = 260 + Math.random() * 5600;
        }
        sv.value = withSequence(
          withTiming(peak, {
            duration: d1,
            easing: Easing.out(Easing.cubic),
          }),
          withTiming(peak * (0.06 + Math.random() * 0.12), { duration: d2 }),
          withTiming(peak * (0.38 + Math.random() * 0.32), { duration: d3 }),
          withTiming(0, { duration: d4, easing: Easing.in(Easing.quad) }),
        );
        const cycle = d1 + d2 + d3 + d4;
        schedulePulse(slot, cycle + pause);
      }, delayMs);
      timeouts.push(id);
    };

    const n = Math.min(clusters.length, INTRACLOUD_FLASH_SLOTS);
    for (let s = 0; s < n; s += 1) {
      schedulePulse(s, s * 50 + Math.random() * 220);
    }

    return () => {
      cancelled = true;
      timeouts.forEach(clearTimeout);
      icFlash.forEach((sv) => {
        cancelAnimation(sv);
        sv.value = 0;
      });
    };
  }, [clusters.length, dramaticStorm, flashTier, intracloudLightning]);

  const smokeMatrix = useDerivedValue(() => translate(drift.value, 0));

  if (width < 32 || height < 32) {
    return null;
  }

  const deep = deckTint === "deep";
  const intracloudGlowBump =
    flashTier === "full" ? 0.06 : flashTier === "subtle" ? 0.022 : 0;
  const intracloudBlurTrim =
    flashTier === "full" ? 1 : flashTier === "subtle" ? 0.35 : 0;

  const cloudMassOpacity = Math.min(
    0.97,
    (darkMode
      ? deep
        ? 0.86
        : 0.8
      : heavyOvercast
        ? deep
          ? 0.94
          : 0.92
        : overcastDay
          ? 0.88
          : 0.82) +
      (dramaticStorm ? 0.07 : 0) +
      intracloudGlowBump,
  );

  const cloudBlur = Math.max(
    8,
    (darkMode ? (deep ? 13 : 12) : heavyOvercast ? (deep ? 13 : 12) : overcastDay ? 11 : 10) -
      (dramaticStorm ? 1 : 0) -
      intracloudBlurTrim,
  );

  const st = Boolean(dramaticStorm);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { width, height }]}>
      <Canvas style={{ width, height, flex: 1 }} pointerEvents="none">
        {/* Body + underbelly only — outer rim/shell is drawn again after lightning */}
        <Group
          blendMode="screen"
          matrix={smokeMatrix}
          opacity={cloudMassOpacity}
        >
          <BlurMask blur={cloudBlur} style="normal" />
          {tileOffsets.map((tile) =>
            clusters.map((c, i) => (
              <Fragment key={`cc-body-${tile}-${i}`}>
                <Circle
                  cx={c.cx + tile}
                  cy={c.cy + 24 * c.scale}
                  r={96 * c.scale}
                  color={
                    st
                      ? "rgba(18,26,44,0.93)"
                      : darkMode
                      ? deep
                        ? "rgba(56,68,88,0.8)"
                        : "rgba(72,86,104,0.74)"
                      : heavyOvercast
                        ? deep
                          ? "rgba(54,72,98,0.84)"
                          : "rgba(70,88,114,0.78)"
                        : overcastDay
                          ? "rgba(84,104,130,0.72)"
                          : "rgba(104,124,152,0.6)"
                  }
                  opacity={
                    darkMode
                      ? deep
                        ? 0.28
                        : 0.24
                      : heavyOvercast
                        ? deep
                          ? 0.32
                          : 0.28
                        : overcastDay
                          ? 0.22
                          : 0.16
                  }
                />
                <Circle
                  cx={c.cx + (-52 + c.puffBias * c.capSpread) * c.scale + tile}
                  cy={c.cy + (12 + c.flankShift * 0.08) * c.scale}
                  r={66 * c.scale * c.capSpread}
                  color={
                    st
                      ? "rgba(42,58,88,0.88)"
                      : darkMode
                      ? deep
                        ? "rgba(148,168,188,0.62)"
                        : "rgba(186,202,220,0.56)"
                      : heavyOvercast
                        ? deep
                          ? "rgba(138,158,182,0.78)"
                          : "rgba(172,190,208,0.74)"
                        : overcastDay
                          ? "rgba(200,214,228,0.78)"
                          : "rgba(232,240,250,0.88)"
                  }
                  opacity={
                    darkMode
                      ? deep
                        ? 0.34
                        : 0.3
                      : heavyOvercast
                        ? deep
                          ? 0.38
                          : 0.35
                        : overcastDay
                          ? 0.38
                          : 0.42
                  }
                />
                <Circle
                  cx={c.cx + (4 + c.puffBias * 0.22) * c.scale + tile}
                  cy={c.cy - 1 * c.scale}
                  r={74 * c.scale}
                  color={
                    st
                      ? "rgba(38,54,82,0.9)"
                      : darkMode
                      ? deep
                        ? "rgba(122,148,172,0.8)"
                        : "rgba(152,172,194,0.76)"
                      : heavyOvercast
                        ? deep
                          ? "rgba(128,152,176,0.86)"
                          : "rgba(156,174,194,0.82)"
                        : overcastDay
                          ? "rgba(190,206,224,0.84)"
                          : "rgba(244,249,255,0.95)"
                  }
                  opacity={
                    darkMode
                      ? deep
                        ? 0.4
                        : 0.36
                      : heavyOvercast
                        ? deep
                          ? 0.44
                          : 0.4
                        : overcastDay
                          ? 0.44
                          : 0.48
                  }
                />
                <Circle
                  cx={c.cx + (70 - c.puffBias * 0.26) * c.scale + tile}
                  cy={c.cy + (13 - c.flankShift * 0.06) * c.scale}
                  r={62 * c.scale * c.capSpread}
                  color={
                    st
                      ? "rgba(44,62,92,0.86)"
                      : darkMode
                      ? deep
                        ? "rgba(138,158,182,0.68)"
                        : "rgba(172,192,214,0.62)"
                      : heavyOvercast
                        ? deep
                          ? "rgba(124,148,176,0.78)"
                          : "rgba(146,168,192,0.72)"
                        : overcastDay
                          ? "rgba(174,194,216,0.74)"
                          : "rgba(224,235,248,0.84)"
                  }
                  opacity={
                    darkMode
                      ? deep
                        ? 0.33
                        : 0.29
                      : heavyOvercast
                        ? deep
                          ? 0.37
                          : 0.33
                        : overcastDay
                          ? 0.35
                          : 0.39
                  }
                />
                <Circle
                  cx={c.cx + 10 * c.scale + tile}
                  cy={c.cy + 40 * c.scale}
                  r={64 * c.scale * c.underTaper}
                  color={
                    st
                      ? "rgba(10,14,26,0.94)"
                      : darkMode
                      ? deep
                        ? "rgba(26,36,48,0.82)"
                        : "rgba(38,50,64,0.76)"
                      : heavyOvercast
                        ? deep
                          ? "rgba(52,68,92,0.88)"
                          : "rgba(70,88,114,0.82)"
                        : overcastDay
                          ? "rgba(90,108,136,0.74)"
                          : "rgba(120,140,168,0.64)"
                  }
                  opacity={Math.min(
                    heavyOvercast
                      ? deep
                        ? 0.4
                        : 0.34
                      : overcastDay
                        ? 0.28
                        : darkMode && deep
                          ? 0.32
                          : 0.24,
                    0.08 + c.shadeBias * 0.1,
                  )}
                />
                <Circle
                  cx={c.cx + (34 + c.flankShift * 0.55) * c.scale + tile}
                  cy={c.cy + 34 * c.scale}
                  r={40 * c.scale * c.underTaper}
                  color={
                    st
                      ? "rgba(14,20,36,0.92)"
                      : darkMode
                      ? deep
                        ? "rgba(34,46,60,0.7)"
                        : "rgba(48,62,78,0.62)"
                      : heavyOvercast
                        ? deep
                          ? "rgba(66,86,112,0.72)"
                          : "rgba(82,102,130,0.66)"
                        : overcastDay
                          ? "rgba(102,122,150,0.58)"
                          : "rgba(132,152,178,0.46)"
                  }
                  opacity={Math.min(
                    heavyOvercast
                      ? deep
                        ? 0.3
                        : 0.24
                      : overcastDay
                        ? 0.2
                        : darkMode && deep
                          ? 0.26
                          : 0.18,
                    0.06 + c.shadeBias * 0.06,
                  )}
                />
              </Fragment>
            )),
          )}
        </Group>
        {/* Outer shell / rim — crisp silhouette; intracloud lightning is drawn *after* this so flashes stay visible. */}
        <Group
          blendMode="screen"
          matrix={smokeMatrix}
          opacity={cloudMassOpacity}
        >
          <BlurMask blur={cloudBlur} style="normal" />
          {tileOffsets.map((tile) =>
            clusters.map((c, i) => (
              <Fragment key={`cc-shell-${tile}-${i}`}>
                <Circle
                  cx={c.cx + 8 * c.scale + tile}
                  cy={c.cy + c.rimLift * c.scale}
                  r={44 * c.scale}
                  color={
                    st
                      ? "rgba(155, 182, 218, 0.52)"
                      : darkMode
                      ? deep
                        ? "rgba(200,216,232,0.36)"
                        : "rgba(244,250,255,0.44)"
                      : heavyOvercast
                        ? deep
                          ? "rgba(168,188,210,0.52)"
                          : "rgba(194,210,228,0.56)"
                        : overcastDay
                          ? "rgba(220,232,244,0.58)"
                          : "rgba(255,255,255,0.64)"
                  }
                  opacity={
                    st
                      ? 0.38
                      : darkMode
                      ? deep
                        ? 0.16
                        : 0.2
                      : heavyOvercast
                        ? deep
                          ? 0.22
                          : 0.24
                        : overcastDay
                          ? 0.26
                          : 0.3
                  }
                />
                <Circle
                  cx={c.cx + (68 + c.flankShift * 0.4) * c.scale + tile}
                  cy={c.cy + 12 * c.scale}
                  r={54 * c.scale}
                  color={
                    st
                      ? "rgba(140, 168, 205, 0.38)"
                      : darkMode
                      ? deep
                        ? "rgba(188,204,222,0.26)"
                        : "rgba(236,244,252,0.3)"
                      : heavyOvercast
                        ? deep
                          ? "rgba(152,174,198,0.34)"
                          : "rgba(176,194,214,0.3)"
                        : overcastDay
                          ? "rgba(206,220,236,0.24)"
                          : "rgba(236,244,252,0.2)"
                  }
                  opacity={
                    st
                      ? 0.26
                      : darkMode
                      ? deep
                        ? 0.13
                        : 0.11
                      : heavyOvercast
                        ? deep
                          ? 0.14
                          : 0.12
                        : overcastDay
                          ? 0.1
                          : 0.09
                  }
                />
              </Fragment>
            )),
          )}
        </Group>
        {intracloudLightning ? (
          <Group matrix={smokeMatrix} blendMode="plus">
            <BlurMask
              blur={flashTier === "full" ? 20 : 11}
              style="normal"
            />
            {tileOffsets.map((tile) =>
              clusters.map((_c, i) => {
                if (i >= INTRACLOUD_FLASH_SLOTS) {
                  return null;
                }
                const pods = intracloudPods[i];
                if (!pods?.length) {
                  return null;
                }
                return (
                  <IntracloudClusterTiles
                    key={`ic-${tile}-${i}`}
                    flashSv={icFlash[i]}
                    pods={pods}
                    tile={tile}
                  />
                );
              }),
            )}
          </Group>
        ) : null}
      </Canvas>
    </View>
  );
});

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

const THUNDER_MS = 4800;

export const ThunderLightningLayer = memo(function ThunderLightningLayer() {
  const { width, height } = useWindowDimensions();
  const pulse = useSharedValue(0);

  const hapticStrike = useCallback(() => {
    if (Platform.OS === "web") {
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, []);

  const hapticRumble = useCallback(() => {
    if (Platform.OS === "web") {
      return;
    }
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, []);

  useEffect(() => {
    pulse.value = 0;
    pulse.value = withRepeat(
      withTiming(1, { duration: THUNDER_MS, easing: Easing.linear }),
      -1,
      false,
    );
  }, [pulse]);

  /** Vibrate when each bolt window begins (pulse crosses threshold upward). */
  useAnimatedReaction(
    () => pulse.value,
    (t, prev) => {
      if (prev === undefined || prev === null) {
        return;
      }
      if (prev > t && prev > 0.92) {
        return;
      }
      if (prev < 0.205 && t >= 0.205) {
        runOnJS(hapticStrike)();
      }
      if (prev < 0.595 && t >= 0.595) {
        runOnJS(hapticRumble)();
      }
      if (prev < 0.795 && t >= 0.795) {
        runOnJS(hapticRumble)();
      }
    },
  );

  /** Sky flash: sharp peaks synced to bolts (not a flat wash); extra white on strike beats. */
  const flashOpacity = useDerivedValue(() => {
    const t = pulse.value;
    let o = flashPeak(t, 0.02, 0.06, 0.1);
    o += boltWindow(t, 0.205, 0.295, 0.72);
    o += boltWindow(t, 0.595, 0.69, 0.58);
    o += boltWindow(t, 0.795, 0.875, 0.48);
    return Math.min(0.98, o);
  });

  /** Main strike — large, dominant. */
  const boltMainOpacity = useDerivedValue(() =>
    boltWindow(pulse.value, 0.205, 0.295, 1),
  );
  /** Secondary strike — different timing + position. */
  const boltSideOpacity = useDerivedValue(() =>
    boltWindow(pulse.value, 0.595, 0.69, 0.96),
  );
  /** Distant fork — smaller, later. */
  const boltFarOpacity = useDerivedValue(() =>
    boltWindow(pulse.value, 0.795, 0.875, 0.82),
  );

  const lightningPaths = useMemo(() => {
    if (width < 32 || height < 32) {
      return null;
    }
    const w = width;
    const h = height;
    const topY = -h * 0.04;
    const m0x = w * 0.52;
    const m1x = m0x - w * 0.11;
    const m2x = m0x + w * 0.09;
    const m3x = m1x - w * 0.08;
    const m4x = m2x + w * 0.12;
    const y0 = topY;
    const y1 = h * 0.14;
    const y2 = h * 0.3;
    const y3 = h * 0.46;
    const y4 = h * 0.58;

    const main = Skia.Path.Make();
    main.moveTo(m0x, y0);
    main.lineTo(m1x, y1);
    main.lineTo(m2x, y2);
    main.lineTo(m3x, y3);
    main.lineTo(m4x, y4);

    const fork1 = Skia.Path.Make();
    fork1.moveTo(m2x, y2);
    fork1.lineTo(m1x - w * 0.14, y2 + h * 0.08);

    const fork2 = Skia.Path.Make();
    fork2.moveTo(m4x, y4);
    fork2.lineTo(m4x + w * 0.07, y4 + h * 0.06);

    const s0x = w * 0.18;
    const s1x = s0x + w * 0.14;
    const s2x = s0x + w * 0.04;
    const s3x = s2x - w * 0.1;
    const sy0 = topY + h * 0.02;
    const sy1 = h * 0.2;
    const sy2 = h * 0.42;
    const sy3 = h * 0.52;

    const side = Skia.Path.Make();
    side.moveTo(s0x, sy0);
    side.lineTo(s1x, sy1);
    side.lineTo(s2x, sy2);
    side.lineTo(s3x, sy3);

    const sideFork = Skia.Path.Make();
    sideFork.moveTo(s1x, sy1);
    sideFork.lineTo(s0x - w * 0.06, sy1 + h * 0.12);

    const f0x = w * 0.82;
    const f1x = f0x - w * 0.06;
    const f2x = f1x + w * 0.04;
    const fy0 = topY;
    const fy1 = h * 0.26;
    const fy2 = h * 0.44;

    const far = Skia.Path.Make();
    far.moveTo(f0x, fy0);
    far.lineTo(f1x, fy1);
    far.lineTo(f2x, fy2);

    return { main, fork1, fork2, side, sideFork, far };
  }, [width, height]);

  if (width < 32 || height < 32 || !lightningPaths) {
    return null;
  }

  const { main, fork1, fork2, side, sideFork, far } = lightningPaths;

  const strokeRound = {
    style: "stroke" as const,
    strokeJoin: "round" as const,
    strokeCap: "round" as const,
  };

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { width, height }]}>
      <Canvas style={{ width, height, flex: 1 }} pointerEvents="none">
        <Group opacity={flashOpacity} blendMode="plus">
          <Rect x={0} y={0} width={width} height={height} color="rgba(255,255,255,0.97)" />
        </Group>

        <Group opacity={boltMainOpacity} blendMode="plus">
          <Group>
            <BlurMask blur={10} style="solid" />
            <Path
              path={main}
              {...strokeRound}
              strokeWidth={18}
              color="rgba(255,255,255,0.45)"
            />
            <Path
              path={fork1}
              {...strokeRound}
              strokeWidth={12}
              color="rgba(255,255,255,0.4)"
            />
            <Path
              path={fork2}
              {...strokeRound}
              strokeWidth={11}
              color="rgba(255,255,255,0.38)"
            />
          </Group>
          <Path path={main} {...strokeRound} strokeWidth={7} color="#ffffff" />
          <Path path={fork1} {...strokeRound} strokeWidth={5} color="#ffffff" />
          <Path path={fork2} {...strokeRound} strokeWidth={4.5} color="#ffffff" />
        </Group>

        <Group opacity={boltSideOpacity} blendMode="plus">
          <Group>
            <BlurMask blur={8} style="solid" />
            <Path
              path={side}
              {...strokeRound}
              strokeWidth={14}
              color="rgba(255,255,255,0.42)"
            />
            <Path
              path={sideFork}
              {...strokeRound}
              strokeWidth={10}
              color="rgba(255,255,255,0.38)"
            />
          </Group>
          <Path path={side} {...strokeRound} strokeWidth={5.5} color="#ffffff" />
          <Path path={sideFork} {...strokeRound} strokeWidth={4} color="#ffffff" />
        </Group>

        <Group opacity={boltFarOpacity} blendMode="plus">
          <Group>
            <BlurMask blur={6} style="solid" />
            <Path
              path={far}
              {...strokeRound}
              strokeWidth={11}
              color="rgba(255,255,255,0.4)"
            />
          </Group>
          <Path path={far} {...strokeRound} strokeWidth={4.5} color="#ffffff" />
        </Group>
      </Canvas>
    </View>
  );
});

export const WeatherAtmosphere = memo(function WeatherAtmosphere({
  condition,
  rainVisualWeight = 1,
  rainScrollMs = ATMOSPHERE_RAIN_MS,
}: {
  condition: WeatherCondition;
  rainVisualWeight?: number;
  rainScrollMs?: number;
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
        duration: rainScrollMs,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
  }, [condition, fallbackScroll, height, rainScrollMs, rainSync]);

  if (Platform.OS === "web") {
    return null;
  }

  if (condition === "rain") {
    const scroll = rainSync?.scroll ?? fallbackScroll;
    return (
      <RainLayer
        scroll={scroll}
        visualWeight={rainVisualWeight}
        width={width}
        height={height}
      />
    );
  }

  if (condition === "snow") {
    return <SnowLayer width={width} height={height} />;
  }

  return null;
});
