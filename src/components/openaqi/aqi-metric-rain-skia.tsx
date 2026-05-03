/**
 * Skia rain with simple particle physics: drops fall from the top, hit the digit
 * band, scatter, and trigger a ripple — stepped on the UI thread via Reanimated.
 * @see https://shopify.github.io/react-native-skia/docs/animations/animations
 * @see https://docs.swmansion.com/react-native-reanimated/docs/advanced/useFrameCallback
 */
import { Canvas, Circle, Group, Line, vec } from "@shopify/react-native-skia";
import { memo, useCallback, useEffect, useMemo } from "react";
import { Platform, StyleSheet, View } from "react-native";
import {
  Easing,
  type FrameInfo,
  type SharedValue,
  useDerivedValue,
  useFrameCallback,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import {
  ATMOSPHERE_RAIN_ANGLE_RAD,
  ATMOSPHERE_RAIN_MS,
} from "./rain-atmosphere-constants";
import {
  type RainAtmosphereSync,
  useRainAtmosphereSync,
} from "./rain-atmosphere-context";

/** Digits-only bounds inside the metric canvas (Skia coordinates = layout box). */
export type DigitHitRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type MetricRainProps = {
  width: number;
  height: number;
  active: boolean;
  digitHitRect: DigitHitRect | null;
  /**
   * Canvas is laid out this many px above the metric row so streaks start higher and
   * blend with full-screen rain instead of appearing in a box on the digits only.
   */
  bleedTop?: number;
};

type SimDrop = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  sw: number;
  alpha: number;
};

type SimScatter = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
};

type SimState = {
  drops: SimDrop[];
  scatters: SimScatter[];
};

type LayoutWorklet = {
  w: number;
  h: number;
  impactY: number;
  hitLeft: number;
  hitRight: number;
  active: number;
  /** Full window height — unwraps `rainScroll` when `withRepeat` snaps 0→H. */
  screenHi: number;
};

const FALLBACK_LINE_HEIGHT = 108;

/** RN `Text` layout `y` sits above real glyph ink (leading/ascent padding). */
function visibleInkTopInset(layoutHeight: number): number {
  return Math.min(26, Math.max(9, layoutHeight * 0.13));
}
const MAX_DROPS = 34;
const MAX_SCATTER = 40;
const DROP_GRAV = 420;
const SCATTER_GRAV = 1450;
const DROP_VY_MIN = 520;
const DROP_VY_RANGE = 220;
const SCATTER_SPEED_MIN = 160;
const SCATTER_SPEED_RANGE = 320;
const SCATTER_LIFE_DECAY = 2.65;

type PhysParams = {
  grav: number;
  /** Matches atmosphere `rotateZ` angle — couples vx to vy like the sky layer. */
  shear: number;
  vyBase: number;
  vySpread: number;
  vxJitter: number;
};

function buildPhysicsParams(rain: RainAtmosphereSync | null): PhysParams {
  if (rain) {
    const vy = (rain.screenHeight * 1000) / ATMOSPHERE_RAIN_MS;
    return {
      grav: 0,
      shear: ATMOSPHERE_RAIN_ANGLE_RAD,
      /** Fall motion is driven by shared `rainScroll`; jitter only for respawn slant. */
      vxJitter: 10,
      vyBase: vy,
      vySpread: 6,
    };
  }
  return {
    grav: DROP_GRAV,
    shear: 0,
    vxJitter: 84,
    vyBase: DROP_VY_MIN + DROP_VY_RANGE * 0.5,
    vySpread: DROP_VY_RANGE,
  };
}

function spawnDropJs(w: number, spreadDepth: number, p: PhysParams): SimDrop {
  const vy = p.vyBase + (Math.random() - 0.5) * p.vySpread;
  const shearVx =
    p.shear !== 0 ? vy * p.shear * (0.68 + Math.random() * 0.72) : 0;
  const vx = shearVx + (Math.random() - 0.5) * p.vxJitter;
  return {
    alpha: 0.24 + Math.random() * 0.26,
    len: 9 + Math.random() * 12,
    sw: 0.68 + Math.random() * 0.52,
    vx,
    vy,
    x: Math.random() * w,
    y: -(20 + Math.random() * spreadDepth),
  };
}

function initSim(w: number, h: number, p: PhysParams): SimState {
  const drops: SimDrop[] = [];
  for (let i = 0; i < MAX_DROPS; i += 1) {
    drops.push(spawnDropJs(w, h + 120, p));
  }
  const scatters: SimScatter[] = Array.from({ length: MAX_SCATTER }, () => ({
    life: 0,
    vx: 0,
    vy: 0,
    x: 0,
    y: 0,
  }));
  return { drops, scatters };
}

function RippleRing({
  life,
  originX,
  impactY,
}: {
  life: SharedValue<number>;
  originX: SharedValue<number>;
  impactY: number;
}) {
  const rad = useDerivedValue(() => 2 + life.value * 14);
  const op = useDerivedValue(() => (1 - life.value) * 0.48);

  return (
    <Circle
      cx={originX}
      cy={impactY}
      color="rgba(190, 228, 255, 0.55)"
      opacity={op}
      r={rad}
    />
  );
}

function PhysDropLine({
  index,
  sim,
}: {
  index: number;
  sim: SharedValue<SimState>;
}) {
  const p1 = useDerivedValue(() => {
    const d = sim.value.drops[index];
    if (!d) {
      return vec(-1, -1);
    }
    const slant = d.vx / (Math.abs(d.vy) + 120);
    return vec(d.x - slant * d.len * 0.55, d.y - d.len);
  });

  const p2 = useDerivedValue(() => {
    const d = sim.value.drops[index];
    if (!d) {
      return vec(-1, -1);
    }
    return vec(d.x, d.y);
  });

  const halo = useDerivedValue(() => {
    const d = sim.value.drops[index];
    const a = d ? d.alpha * 0.58 : 0;
    return `rgba(165, 208, 245, ${a})`;
  });

  const core = useDerivedValue(() => {
    const d = sim.value.drops[index];
    const a = d ? d.alpha : 0;
    return `rgba(238, 248, 255, ${a})`;
  });

  const sw = useDerivedValue(() => sim.value.drops[index]?.sw ?? 0);
  const sw2 = useDerivedValue(() => (sim.value.drops[index]?.sw ?? 0) * 2);

  return (
    <Group>
      <Line
        color={halo}
        p1={p1}
        p2={p2}
        strokeCap="round"
        strokeWidth={sw2}
        style="stroke"
      />
      <Line
        color={core}
        p1={p1}
        p2={p2}
        strokeCap="round"
        strokeWidth={sw}
        style="stroke"
      />
    </Group>
  );
}

function ScatterDot({
  index,
  sim,
}: {
  index: number;
  sim: SharedValue<SimState>;
}) {
  const cx = useDerivedValue(() => sim.value.scatters[index]?.x ?? -300);
  const cy = useDerivedValue(() => sim.value.scatters[index]?.y ?? -300);
  const op = useDerivedValue(() =>
    Math.max(0, Math.min(1, sim.value.scatters[index]?.life ?? 0)),
  );
  const r = useDerivedValue(() => {
    const L = Math.max(0, Math.min(1, sim.value.scatters[index]?.life ?? 0));
    return 0.75 + (1 - L) * 2.8;
  });

  const color = useDerivedValue(() => {
    const o = Math.max(0, Math.min(1, sim.value.scatters[index]?.life ?? 0));
    return `rgba(236, 248, 255, ${0.35 + o * 0.6})`;
  });

  return (
    <Circle
      color={color}
      cx={cx}
      cy={cy}
      opacity={op}
      r={r}
    />
  );
}

const AqiMetricRainSkiaInner = memo(function AqiMetricRainSkiaInner({
  width,
  height,
  active,
  digitHitRect,
  bleedTop = 0,
}: MetricRainProps) {
  const rainAtmosphere = useRainAtmosphereSync();
  const physicsSV = useSharedValue<PhysParams>(buildPhysicsParams(null));
  const sim = useSharedValue<SimState>(
    initSim(width, height, buildPhysicsParams(null)),
  );
  const layoutSV = useSharedValue<LayoutWorklet>({
    active: 0,
    h: height,
    hitLeft: 8,
    hitRight: width - 8,
    impactY: Math.max(8, height - FALLBACK_LINE_HEIGHT),
    screenHi: height,
    w: width,
  });

  const zeroScroll = useSharedValue(0);
  const rainScrollSV = rainAtmosphere?.scroll ?? zeroScroll;
  const lastRainScrollSV = useSharedValue(0);

  const splashLife = useSharedValue(1);
  const splashX = useSharedValue(width * 0.5);

  const impactYUi = useMemo(() => {
    const bleed = bleedTop;
    if (digitHitRect && digitHitRect.width > 4 && digitHitRect.height > 4) {
      return bleed + digitHitRect.y + visibleInkTopInset(digitHitRect.height);
    }
    const rowH = Math.max(0, height - bleed);
    return (
      bleed +
      Math.max(
        8,
        rowH -
          FALLBACK_LINE_HEIGHT +
          visibleInkTopInset(FALLBACK_LINE_HEIGHT),
      )
    );
  }, [bleedTop, digitHitRect, height]);

  useEffect(() => {
    const impactY = impactYUi;
    const hitLeft =
      digitHitRect && digitHitRect.width > 12 ? digitHitRect.x : 8;
    const hitRight =
      digitHitRect && digitHitRect.width > 12
        ? digitHitRect.x + digitHitRect.width
        : width - 8;
    layoutSV.value = {
      active: active && width >= 8 ? 1 : 0,
      h: height,
      hitLeft,
      hitRight,
      impactY,
      screenHi: rainAtmosphere?.screenHeight ?? height,
      w: width,
    };
  }, [active, digitHitRect, height, impactYUi, layoutSV, rainAtmosphere, width]);

  useEffect(() => {
    const p = buildPhysicsParams(rainAtmosphere);
    physicsSV.value = p;
    sim.value = initSim(width, height, p);
  }, [height, rainAtmosphere, sim, width]);

  useEffect(() => {
    if (rainAtmosphere && active) {
      lastRainScrollSV.value = rainAtmosphere.scroll.value;
    }
  }, [active, rainAtmosphere, lastRainScrollSV]);

  const onFrame = useCallback(
    (frameInfo: FrameInfo) => {
      "worklet";
      const L = layoutSV.value;
      if (!L.active || L.w < 8) {
        return;
      }

      const P = physicsSV.value;
      const synced = P.grav === 0;
      const sh = Math.max(L.screenHi, L.h);

      const dtRaw = frameInfo.timeSincePreviousFrame ?? 16.7;
      const dt = Math.min(dtRaw / 1000, 0.034);

      const dropsIn = sim.value.drops;
      const scIn = sim.value.scatters;
      const drops: SimDrop[] = [];
      for (let i = 0; i < dropsIn.length; i += 1) {
        drops.push({ ...dropsIn[i] });
      }
      const scatters: SimScatter[] = [];
      for (let i = 0; i < scIn.length; i += 1) {
        scatters.push({ ...scIn[i] });
      }

      const spawnSplash = (hitX: number, hitY: number) => {
        splashX.value = hitX;
        splashLife.value = 0;
        splashLife.value = withTiming(1, {
          duration: 430,
          easing: Easing.out(Easing.cubic),
        });

        let spawned = 0;
        for (let s = 0; s < scatters.length && spawned < 16; s += 1) {
          if (scatters[s].life > 0.05) {
            continue;
          }
          const u = Math.random() * Math.PI * 2;
          const vBias = -Math.PI * 0.5 * (0.35 + Math.random() * 0.65);
          const ang = u * 0.55 + vBias;
          const sp = SCATTER_SPEED_MIN + Math.random() * SCATTER_SPEED_RANGE;
          scatters[s] = {
            life: 1,
            vx: Math.cos(ang) * sp + (Math.random() - 0.5) * 40,
            vy: Math.sin(ang) * sp - 40 - Math.random() * 120,
            x: hitX + (Math.random() - 0.5) * 4,
            y: hitY + (Math.random() - 0.5) * 3,
          };
          spawned += 1;
        }
      };

      const spawnX = () => {
        if (Math.random() < 0.62 && L.hitRight > L.hitLeft + 16) {
          return L.hitLeft + Math.random() * (L.hitRight - L.hitLeft);
        }
        return 4 + Math.random() * (L.w - 8);
      };

      let dSFrame = 0;
      let lateralStep = 0;
      let nomVyFrame = 0;
      let nomVxFrame = 0;
      if (synced) {
        const scr = rainScrollSV.value;
        let dS = scr - lastRainScrollSV.value;
        if (dS < -sh * 0.45) {
          dS += sh;
        }
        if (dS > sh * 0.45) {
          dS -= sh;
        }
        lastRainScrollSV.value = scr;
        dSFrame = dS;
        lateralStep = dS * Math.sin(ATMOSPHERE_RAIN_ANGLE_RAD);
        nomVyFrame = (sh * 1000) / ATMOSPHERE_RAIN_MS;
        nomVxFrame = nomVyFrame * Math.sin(ATMOSPHERE_RAIN_ANGLE_RAD);
      }

      for (let i = 0; i < drops.length; i += 1) {
        const d = drops[i];
        const yPrev = d.y;

        if (synced) {
          d.y += dSFrame;
          d.x += lateralStep;
          d.vy = nomVyFrame;
          d.vx = nomVxFrame;
        } else {
          d.vy += P.grav * dt;
          d.y += d.vy * dt;
          d.x += d.vx * dt;
        }

        const hitBand =
          yPrev < L.impactY &&
          d.y >= L.impactY &&
          d.x >= L.hitLeft &&
          d.x <= L.hitRight;

        if (hitBand) {
          const hx = Math.max(L.hitLeft, Math.min(L.hitRight, d.x));
          spawnSplash(hx, L.impactY);
          const vy = P.vyBase + (Math.random() - 0.5) * P.vySpread;
          const shearVx =
            P.shear !== 0 ? vy * P.shear * (0.68 + Math.random() * 0.72) : 0;
          const vx = shearVx + (Math.random() - 0.5) * P.vxJitter;
          drops[i] = {
            alpha: 0.24 + Math.random() * 0.26,
            len: 9 + Math.random() * 12,
            sw: 0.68 + Math.random() * 0.52,
            vx,
            vy,
            x: spawnX(),
            y: -12 - Math.random() * 70,
          };
          continue;
        }

        if (d.y > L.h + 36) {
          const vy = P.vyBase + (Math.random() - 0.5) * P.vySpread;
          const shearVx =
            P.shear !== 0 ? vy * P.shear * (0.68 + Math.random() * 0.72) : 0;
          const vx = shearVx + (Math.random() - 0.5) * P.vxJitter;
          drops[i] = {
            alpha: 0.24 + Math.random() * 0.26,
            len: 9 + Math.random() * 12,
            sw: 0.68 + Math.random() * 0.52,
            vx,
            vy,
            x: spawnX(),
            y: -20 - Math.random() * 90,
          };
          continue;
        }

        drops[i] = d;
      }

      for (let i = 0; i < scatters.length; i += 1) {
        const p = scatters[i];
        if (p.life <= 0) {
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += SCATTER_GRAV * dt;
        p.vx *= 0.985;
        p.life -= dt * SCATTER_LIFE_DECAY;
        if (p.life < 0) {
          p.life = 0;
        }
        scatters[i] = p;
      }

      sim.value = { drops, scatters };
    },
    [rainScrollSV],
  );

  const frame = useFrameCallback(onFrame, false);

  useEffect(() => {
    frame.setActive(Boolean(active) && width >= 8);
  }, [active, frame, width]);

  const dropIndices = useMemo(
    () => Array.from({ length: MAX_DROPS }, (_, i) => i),
    [],
  );
  const scatterIndices = useMemo(
    () => Array.from({ length: MAX_SCATTER }, (_, i) => i),
    [],
  );

  if (width < 8 || height < 8) {
    return null;
  }

  return (
    <Canvas style={styles.canvas} pointerEvents="none">
      <Group blendMode="screen" opacity={0.74}>
        {dropIndices.map((i) => (
          <PhysDropLine key={`d-${i}`} index={i} sim={sim} />
        ))}
      </Group>
      <Group blendMode="screen" opacity={0.96}>
        {scatterIndices.map((i) => (
          <ScatterDot key={`s-${i}`} index={i} sim={sim} />
        ))}
        <RippleRing
          impactY={impactYUi}
          life={splashLife}
          originX={splashX}
        />
      </Group>
    </Canvas>
  );
});

export const AqiMetricRainSkia = memo(function AqiMetricRainSkia(
  props: MetricRainProps,
) {
  if (Platform.OS === "web" || !props.active || props.width < 8) {
    return null;
  }
  return (
    <View style={styles.fill} pointerEvents="none">
      <AqiMetricRainSkiaInner {...props} />
    </View>
  );
});

const styles = StyleSheet.create({
  fill: {
    ...StyleSheet.absoluteFillObject,
  },
  canvas: {
    flex: 1,
  },
});
