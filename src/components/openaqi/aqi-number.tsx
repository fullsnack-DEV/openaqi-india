import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
    cancelAnimation,
    Easing,
    useAnimatedStyle,
    useSharedValue,
    withRepeat,
    withTiming,
} from "react-native-reanimated";

import { AppText } from "./app-text";
import { AqiMetricHeatSkia } from "./aqi-metric-heat-skia";
import { AqiMetricRainSkia, type DigitHitRect } from "./aqi-metric-rain-skia";

import { OpenAqiTokens } from "@/constants/theme";
import { AqiResult } from "@/domain/types";

type AqiNumberProps = {
  aqi: AqiResult | null;
  /** Allows preview/merged weather condition to turn on the same heat treatment. */
  heatInteractive?: boolean;
  /** Skia rain + splashes on the numerals (no UI-thread pulse). */
  rainInteractive?: boolean;
  /** Snowfall physics on numerals (same engine as rain, without splash). */
  snowInteractive?: boolean;
  /** Skia fire bloom over the numerals when station air is hot. */
  tempCelsius?: number | null;
  /**
   * When false, digit heat from live °C≥35 is off (e.g. atmosphere test chips).
   * Condition-driven heat via {@link heatInteractive} is unchanged.
   */
  heatFromLiveTemperature?: boolean;
};

export function AqiNumber({
  aqi,
  heatInteractive,
  rainInteractive,
  snowInteractive,
  tempCelsius,
  heatFromLiveTemperature = true,
}: AqiNumberProps) {
  const target = aqi?.value ?? 0;
  const isHotTemperature =
    tempCelsius != null && Number.isFinite(tempCelsius) && tempCelsius >= 35;
  const shouldShowHeat =
    !rainInteractive &&
    !snowInteractive &&
    Boolean(
      heatInteractive ||
        (heatFromLiveTemperature && isHotTemperature),
    );
  const precipMode: "rain" | "snow" | null = rainInteractive
    ? "rain"
    : snowInteractive
      ? "snow"
      : null;
  const heatTempCelsius = isHotTemperature ? tempCelsius : 39;
  const entrance = useSharedValue(0);
  const freezePulse = useSharedValue(0);
  const [displayValue, setDisplayValue] = useState(0);
  const displayRef = useRef(0);
  const metricSurfaceRef = useRef<View>(null);
  const { height: windowHeight } = useWindowDimensions();
  const [metricBox, setMetricBox] = useState({ width: 0, height: 0 });
  const [digitHitRect, setDigitHitRect] = useState<DigitHitRect | null>(null);
  /** Pixels from window top down to metric row — canvas spans full height above digits. */
  const [rainBleedTop, setRainBleedTop] = useState(() =>
    Math.min(windowHeight * 0.55, 420),
  );
  const heatBleedTop = Math.max(0, rainBleedTop);
  const heatBleedSide = 18;

  const measureRainBleed = useCallback(() => {
    metricSurfaceRef.current?.measureInWindow((_x, winY) => {
      setRainBleedTop(Math.max(0, winY));
    });
  }, []);

  useEffect(() => {
    const from = displayRef.current;
    const startedAt = Date.now();
    let frame = 0;

    entrance.value = 0;
    entrance.value = withTiming(1, { duration: 650 });

    const tick = () => {
      const elapsed = Date.now() - startedAt;
      const progress = Math.min(elapsed / 650, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const nextValue = Math.round(from + (target - from) * eased);

      displayRef.current = nextValue;
      setDisplayValue(nextValue);

      if (progress < 1) {
        frame = requestAnimationFrame(tick);
      }
    };

    frame = requestAnimationFrame(tick);

    return () => cancelAnimationFrame(frame);
  }, [entrance, target]);

  useEffect(() => {
    if ((!precipMode && !shouldShowHeat) || metricBox.width <= 0) {
      return;
    }
    const id = requestAnimationFrame(() => measureRainBleed());
    return () => cancelAnimationFrame(id);
  }, [
    measureRainBleed,
    metricBox.width,
    precipMode,
    shouldShowHeat,
    windowHeight,
  ]);

  useEffect(() => {
    if (!snowInteractive) {
      cancelAnimation(freezePulse);
      freezePulse.value = 0;
      return;
    }
    freezePulse.value = 0;
    freezePulse.value = withRepeat(
      withTiming(1, { duration: 2200, easing: Easing.inOut(Easing.sin) }),
      -1,
      true,
    );
    return () => {
      cancelAnimation(freezePulse);
    };
  }, [freezePulse, snowInteractive]);

  const metricMotion = useAnimatedStyle(() => {
    const frost = snowInteractive ? freezePulse.value : 0;
    return {
      opacity: 0.88 + entrance.value * 0.12,
      textShadowColor: `rgba(215, 242, 255, ${snowInteractive ? 0.3 + frost * 0.45 : 0})`,
      textShadowOffset: { width: 0, height: 0 },
      textShadowRadius: snowInteractive ? 5 + frost * 5 : 0,
      transform: [{ scale: 0.98 + entrance.value * 0.02 + frost * 0.004 }],
    };
  });

  return (
    <View>
      <View
        ref={metricSurfaceRef}
        collapsable={false}
        style={styles.metricSurface}
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          setMetricBox({ width, height });
          requestAnimationFrame(() => measureRainBleed());
        }}
      >
        {precipMode && metricBox.width > 0 && metricBox.height > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.rainBleed,
              {
                height: metricBox.height + rainBleedTop,
                top: -rainBleedTop,
                width: metricBox.width,
              },
            ]}
          >
            <AqiMetricRainSkia
              active={Boolean(precipMode)}
              bleedTop={rainBleedTop}
              digitHitRect={digitHitRect}
              height={metricBox.height + rainBleedTop}
              mode={precipMode}
              width={metricBox.width}
            />
          </View>
        ) : null}
        <Animated.View style={styles.rowForeground}>
          <Animated.Text
            onLayout={(e) => {
              const { x, y, width: dw, height: dh } = e.nativeEvent.layout;
              setDigitHitRect({ height: dh, width: dw, x, y });
            }}
            style={[
              styles.metric,
              metricMotion,
              aqi &&
                (snowInteractive
                  ? { color: frostAqiColor(aqi.color) }
                  : { color: softenAqiColor(aqi.color) }),
            ]}
          >
            {aqi ? displayValue : "--"}
          </Animated.Text>
          <AppText variant="bodyStrong" style={styles.unit}>
            AQI
          </AppText>
        </Animated.View>
        {shouldShowHeat && metricBox.width > 0 && metricBox.height > 0 ? (
          <View
            pointerEvents="none"
            style={[
              styles.heatLayer,
              {
                height: metricBox.height + heatBleedTop,
                left: -heatBleedSide,
                top: -heatBleedTop,
                width: metricBox.width + heatBleedSide * 2,
              },
            ]}
          >
            <AqiMetricHeatSkia
              active={shouldShowHeat}
              digitHitRect={
                digitHitRect
                  ? {
                      ...digitHitRect,
                      x: digitHitRect.x + heatBleedSide,
                      y: digitHitRect.y + heatBleedTop,
                    }
                  : null
              }
              height={metricBox.height + heatBleedTop}
              tempCelsius={heatTempCelsius}
              width={metricBox.width + heatBleedSide * 2}
            />
          </View>
        ) : null}
      </View>
      <View style={styles.metaRow}>
        <View
          style={[
            styles.dot,
            { backgroundColor: aqi?.color ?? OpenAqiTokens.color.faint },
          ]}
        />
        <AppText variant="bodyStrong">{aqi?.category ?? "No data"}</AppText>
        <View style={styles.divider} />
        <AppText variant="body">
          {aqi ? `${aqi.label} leads` : "Awaiting readings"}
        </AppText>
      </View>
    </View>
  );
}

function softenAqiColor(color: string) {
  if (color === "#f7c948") {
    return "#f4bf3d";
  }
  return color;
}

function frostAqiColor(color: string) {
  if (color === "#a3e635") {
    return "#b9f4b3";
  }
  return "#d6f1ff";
}

const styles = StyleSheet.create({
  metricSurface: {
    alignSelf: "flex-start",
    overflow: "visible",
    position: "relative",
    zIndex: 0,
  },
  rainBleed: {
    left: 0,
    position: "absolute",
    zIndex: 0,
  },
  heatLayer: {
    left: 0,
    position: "absolute",
    zIndex: 1,
  },
  rowForeground: {
    alignItems: "flex-end",
    flexDirection: "row",
    position: "relative",
    zIndex: 2,
  },
  metric: {
    color: OpenAqiTokens.color.cream,
    fontSize: 100,
    fontWeight: "900",
    letterSpacing: 0,
    lineHeight: 108,
  },
  unit: {
    marginBottom: 20,
    marginLeft: 8,
    color: OpenAqiTokens.color.ink,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: -4,
  },
  dot: {
    height: 9,
    width: 9,
    borderRadius: 5,
  },
  divider: {
    width: StyleSheet.hairlineWidth,
    height: 20,
    backgroundColor: OpenAqiTokens.color.border,
  },
});
