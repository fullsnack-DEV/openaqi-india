import { LinearGradient } from "expo-linear-gradient";
import { PropsWithChildren, useEffect, useMemo } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { Easing, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { OpenAqiTokens } from "@/constants/theme";
import { buildAtmospherePalette } from "@/domain/atmosphere-colors";
import type { AqiCategory, WeatherCondition } from "@/domain/types";
import { useIsNight } from "@/hooks/use-is-night";

import { AtmosphereMovingSheen, NightMovingVeil } from "./atmosphere-moving-sheen";
import { ATMOSPHERE_RAIN_MS } from "./rain-atmosphere-constants";
import { RainAtmosphereContext } from "./rain-atmosphere-context";
import {
  HeatMovingGradient,
  NightStarsLayer,
  WeatherAtmosphere,
} from "./weather-atmosphere";

const CONDITION_WASH: Record<
  WeatherCondition,
  [string, string, string, string]
> = {
  clear: [
    "rgba(255, 196, 86, 0.18)",
    "rgba(128, 112, 48, 0.14)",
    "rgba(4, 32, 36, 0.24)",
    "rgba(6, 17, 22, 0.74)",
  ],
  haze: [
    "rgba(190, 148, 65, 0.2)",
    "rgba(113, 92, 53, 0.22)",
    "rgba(5, 33, 37, 0.34)",
    "rgba(6, 17, 22, 0.78)",
  ],
  rain: [
    "rgba(82, 123, 154, 0.46)",
    "rgba(35, 103, 112, 0.34)",
    "rgba(8, 42, 50, 0.42)",
    "rgba(6, 17, 22, 0.8)",
  ],
  snow: [
    "rgba(222, 237, 244, 0.5)",
    "rgba(122, 157, 177, 0.28)",
    "rgba(17, 54, 67, 0.34)",
    "rgba(6, 17, 22, 0.78)",
  ],
  heat: [
    "rgba(231, 118, 48, 0.34)",
    "rgba(160, 72, 42, 0.28)",
    "rgba(20, 51, 56, 0.36)",
    "rgba(6, 17, 22, 0.78)",
  ],
  wind: [
    "rgba(49, 154, 133, 0.36)",
    "rgba(100, 127, 68, 0.24)",
    "rgba(9, 59, 61, 0.34)",
    "rgba(6, 17, 22, 0.78)",
  ],
};

/** Desaturated, near-black tint — daytime washes stay vivid teal/orange. */
function washGradient(
  condition: WeatherCondition,
  isNight: boolean,
): [string, string, string, string] {
  const base = CONDITION_WASH[condition];
  if (!isNight) {
    return base;
  }
  const nightMap: Record<
    WeatherCondition,
    [string, string, string, string]
  > = {
    clear: [
      "rgba(5, 8, 14, 0.2)",
      "rgba(3, 6, 10, 0.18)",
      "rgba(1, 3, 8, 0.36)",
      "rgba(0, 0, 0, 0.92)",
    ],
    haze: [
      "rgba(8, 10, 14, 0.24)",
      "rgba(5, 7, 10, 0.2)",
      "rgba(2, 4, 8, 0.4)",
      "rgba(0, 0, 0, 0.91)",
    ],
    rain: [
      "rgba(4, 10, 16, 0.22)",
      "rgba(2, 6, 12, 0.18)",
      "rgba(1, 3, 8, 0.42)",
      "rgba(0, 0, 0, 0.93)",
    ],
    snow: [
      "rgba(10, 14, 20, 0.24)",
      "rgba(6, 10, 14, 0.18)",
      "rgba(2, 5, 10, 0.38)",
      "rgba(0, 0, 0, 0.91)",
    ],
    heat: [
      "rgba(12, 6, 4, 0.18)",
      "rgba(6, 3, 2, 0.16)",
      "rgba(3, 2, 2, 0.34)",
      "rgba(0, 0, 0, 0.9)",
    ],
    wind: [
      "rgba(4, 12, 12, 0.22)",
      "rgba(2, 8, 10, 0.18)",
      "rgba(1, 4, 6, 0.38)",
      "rgba(0, 0, 0, 0.92)",
    ],
  };
  return nightMap[condition] ?? base;
}

type WeatherBackdropProps = PropsWithChildren<{
  condition: WeatherCondition;
  /** When set (e.g. home screen), sky tones follow AQI + temperature as well as weather. */
  aqiCategory?: AqiCategory | null;
  tempCelsius?: number | null;
  /** Station coordinates → solar night; without them, device local clock (~19:15–05:45). */
  latitude?: number | null;
  longitude?: number | null;
}>;

export function WeatherBackdrop({
  children,
  condition = "haze",
  aqiCategory,
  tempCelsius,
  latitude,
  longitude,
}: WeatherBackdropProps) {
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const rainScroll = useSharedValue(0);

  useEffect(() => {
    if (condition !== "rain" || Platform.OS === "web") {
      rainScroll.value = 0;
      return;
    }
    rainScroll.value = 0;
    rainScroll.value = withRepeat(
      withTiming(screenHeight, {
        duration: ATMOSPHERE_RAIN_MS,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
  }, [condition, rainScroll, screenHeight]);

  const rainSyncValue = useMemo(() => {
    if (condition !== "rain" || Platform.OS === "web") {
      return null;
    }
    return {
      screenHeight,
      screenWidth,
      scroll: rainScroll,
    };
  }, [condition, rainScroll, screenHeight, screenWidth]);

  const isNight = useIsNight(latitude, longitude);
  const wash = useMemo(
    () => washGradient(condition, isNight),
    [condition, isNight],
  );
  const palette = useMemo(
    () =>
      buildAtmospherePalette(condition, aqiCategory, tempCelsius, {
        isNight,
      }),
    [aqiCategory, condition, isNight, tempCelsius],
  );
  const colors = palette.base;

  return (
    <RainAtmosphereContext.Provider value={rainSyncValue}>
      <View style={styles.container}>
        <LinearGradient
          colors={colors}
          locations={[0, 0.38, 0.68, 1]}
          style={StyleSheet.absoluteFill}
        />
        <AtmosphereMovingSheen
          nightMuted={isNight}
          sheen={palette.sheen}
        />
        {isNight ? <NightMovingVeil /> : null}
        <LinearGradient
          colors={wash}
          locations={[0, 0.34, 0.64, 1]}
          style={StyleSheet.absoluteFill}
        />
        {condition === "heat" ? (
          <HeatMovingGradient tempCelsius={tempCelsius} />
        ) : null}
        <LinearGradient
          colors={["rgba(6,17,22,0)", "rgba(6,17,22,0.16)", "#061116"]}
          locations={[0, 0.55, 1]}
          style={StyleSheet.absoluteFill}
        />
        {isNight ? <NightStarsLayer /> : null}
        <WeatherAtmosphere condition={condition} />
        {children}
      </View>
    </RainAtmosphereContext.Provider>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: OpenAqiTokens.color.canvas,
  },
});
