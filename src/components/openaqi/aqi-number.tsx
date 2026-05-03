import { useCallback, useEffect, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import {
  AqiMetricRainSkia,
  type DigitHitRect,
} from "./aqi-metric-rain-skia";
import { AppText } from "./app-text";

import { OpenAqiTokens } from "@/constants/theme";
import { AqiResult } from "@/domain/types";

type AqiNumberProps = {
  aqi: AqiResult | null;
  /** Skia rain + splashes on the numerals (no UI-thread pulse). */
  rainInteractive?: boolean;
};

export function AqiNumber({ aqi, rainInteractive }: AqiNumberProps) {
  const target = aqi?.value ?? 0;
  const entrance = useSharedValue(0);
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
    if (!rainInteractive || metricBox.width <= 0) {
      return;
    }
    const id = requestAnimationFrame(() => measureRainBleed());
    return () => cancelAnimationFrame(id);
  }, [measureRainBleed, metricBox.width, rainInteractive, windowHeight]);

  const metricMotion = useAnimatedStyle(() => ({
    opacity: 0.88 + entrance.value * 0.12,
    transform: [{ scale: 0.98 + entrance.value * 0.02 }],
  }));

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
        {rainInteractive && metricBox.width > 0 && metricBox.height > 0 ? (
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
              active={rainInteractive}
              bleedTop={rainBleedTop}
              digitHitRect={digitHitRect}
              height={metricBox.height + rainBleedTop}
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
              aqi && { color: softenAqiColor(aqi.color) },
            ]}
          >
            {aqi ? displayValue : "--"}
          </Animated.Text>
          <AppText variant="bodyStrong" style={styles.unit}>
            AQI
          </AppText>
        </Animated.View>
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
  rowForeground: {
    alignItems: "flex-end",
    flexDirection: "row",
    position: "relative",
    zIndex: 1,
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
