import { LinearGradient } from "expo-linear-gradient";
import { PropsWithChildren, useEffect, useMemo } from "react";
import { Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { Easing, useSharedValue, withRepeat, withTiming } from "react-native-reanimated";

import { OpenAqiTokens } from "@/constants/theme";
import { buildAtmospherePalette } from "@/domain/atmosphere-colors";
import type { AtmospherePresentation } from "@/domain/atmosphere-presentation";
import type { AqiCategory, WeatherCondition } from "@/domain/types";
import { useIsNight } from "@/hooks/use-is-night";
import { useAtmospherePreviewStore } from "@/store/atmosphere-preview";

import {
  AtmosphereMovingSheen,
  NightMovingVeil,
} from "./atmosphere-moving-sheen";
import { RainAtmosphereContext } from "./rain-atmosphere-context";
import {
  CloudSmokeLayer,
  NightStarsLayer,
  ThunderLightningLayer,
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
    "rgba(176, 206, 232, 0.18)",
    "rgba(126, 168, 205, 0.14)",
    "rgba(26, 72, 102, 0.2)",
    "rgba(6, 17, 22, 0.56)",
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
      "rgba(8, 10, 14, 0.18)",
      "rgba(5, 7, 10, 0.14)",
      "rgba(2, 4, 8, 0.34)",
      "rgba(0, 0, 0, 0.86)",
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
  atmosphere: AtmospherePresentation;
  /** When set (e.g. home screen), sky tones follow AQI + temperature as well as weather. */
  aqiCategory?: AqiCategory | null;
  tempCelsius?: number | null;
  /** Station coordinates → solar night; without them, device local clock (~19:15–05:45). */
  latitude?: number | null;
  longitude?: number | null;
}>;

export function WeatherBackdrop({
  children,
  atmosphere,
  aqiCategory,
  tempCelsius,
  latitude,
  longitude,
}: WeatherBackdropProps) {
  const condition = atmosphere.condition;
  const { height: screenHeight, width: screenWidth } = useWindowDimensions();
  const rainScroll = useSharedValue(0);
  const rainScrollMs = atmosphere.rainScrollMs;

  useEffect(() => {
    if (condition !== "rain" || Platform.OS === "web") {
      rainScroll.value = 0;
      return;
    }
    rainScroll.value = 0;
    rainScroll.value = withRepeat(
      withTiming(screenHeight, {
        duration: rainScrollMs,
        easing: Easing.linear,
      }),
      -1,
      false,
    );
  }, [condition, rainScroll, screenHeight, rainScrollMs]);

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
  const previewMode = useAtmospherePreviewStore((s) => s.mode);
  const thunderMode = atmosphere.showThunder;
  const lightningPreview = previewMode === "lightning";
  /** Thunder chip: rain + subtle intracloud only (no fork bolt). */
  const thunderMutedPreview = previewMode === "thunder";
  const thunderstormPreview = previewMode === "thunderstorm";
  /** Same sheet clouds + intracloud streaks for Lightning / Thunder / Thunderstorm previews. */
  const sheetLightningLook =
    lightningPreview || thunderMutedPreview || thunderstormPreview;
  /** Fork + sky flash: not the muted Thunder-only chip (that chip is sheet-only). */
  const showForkLightning =
    lightningPreview || (thunderMode && !thunderMutedPreview);
  const cloudyDarkMode =
    previewMode === "cloudy-dark" ||
    (previewMode === "auto" && atmosphere.cloudDeck === "dark");
  const cloudyPlusMode =
    previewMode === "cloudy-plus" ||
    (previewMode === "auto" && atmosphere.cloudDeck === "heavy");
  const cloudyPreviewMode =
    previewMode === "cloudy" ||
    (previewMode === "auto" &&
      atmosphere.cloudDeck === "default" &&
      condition === "haze");
  const overcastDay = condition === "haze" && cloudyPreviewMode && !isNight;
  const heavyOvercastDay =
    condition === "haze" &&
    (lightningPreview || (!isNight && cloudyPlusMode));
  const cloudyDarkDay = condition === "haze" && cloudyDarkMode && !isNight;

  const sheetThunderActive =
    lightningPreview ||
    (condition === "haze" &&
      (cloudyPreviewMode ||
        cloudyPlusMode ||
        cloudyDarkMode ||
        heavyOvercastDay ||
        cloudyDarkDay)) ||
    (condition === "rain" && thunderMode);

  const stormThunderSky =
    sheetThunderActive && (!isNight || sheetLightningLook);

  const wash = useMemo((): [string, string, string, string] =>
    sheetLightningLook && !isNight
      ? [
          "rgba(118, 158, 198, 0.36)",
          "rgba(86, 126, 168, 0.4)",
          "rgba(36, 72, 104, 0.46)",
          "rgba(14, 38, 56, 0.58)",
        ]
      : sheetLightningLook && isNight
        ? [
            "rgba(38, 52, 72, 0.44)",
            "rgba(24, 36, 56, 0.42)",
            "rgba(14, 26, 44, 0.5)",
            "rgba(6, 14, 28, 0.78)",
          ]
        : thunderMode && !isNight
        ? [
            "rgba(58, 88, 118, 0.34)",
            "rgba(40, 72, 102, 0.42)",
            "rgba(12, 40, 64, 0.52)",
            "rgba(6, 22, 36, 0.82)",
          ]
        : cloudyDarkDay
          ? [
              "rgba(48, 72, 100, 0.38)",
              "rgba(32, 54, 82, 0.42)",
              "rgba(12, 32, 56, 0.52)",
              "rgba(6, 18, 34, 0.8)",
            ]
          : heavyOvercastDay
            ? [
                "rgba(64, 94, 128, 0.38)",
                "rgba(44, 74, 104, 0.42)",
                "rgba(18, 48, 76, 0.52)",
                "rgba(8, 22, 38, 0.8)",
              ]
            : overcastDay
              ? [
                  "rgba(108, 140, 172, 0.26)",
                  "rgba(80, 114, 148, 0.3)",
                  "rgba(28, 64, 96, 0.38)",
                  "rgba(10, 28, 44, 0.66)",
                ]
              : washGradient(condition, isNight),
    [
      condition,
      isNight,
      sheetLightningLook,
      overcastDay,
      heavyOvercastDay,
      thunderMode,
      cloudyDarkDay,
    ],
  );
  const bottomShade = useMemo<[string, string, string]>(() => {
    if (sheetLightningLook) {
      if (!isNight) {
        return [
          "rgba(10,22,36,0.1)",
          "rgba(12,34,52,0.22)",
          "rgba(6,22,40,0.52)",
        ];
      }
      return [
        "rgba(8,16,28,0.14)",
        "rgba(8,22,38,0.28)",
        "rgba(4,14,28,0.62)",
      ];
    }
    if (condition === "haze") {
      if (heavyOvercastDay) {
        return [
          "rgba(8,20,32,0.14)",
          "rgba(10,30,46,0.38)",
          "rgba(4,18,34,0.82)",
        ];
      }
      if (cloudyDarkDay) {
        return [
          "rgba(6,18,30,0.14)",
          "rgba(8,26,40,0.34)",
          "rgba(4,16,30,0.8)",
        ];
      }
      if (overcastDay) {
        return [
          "rgba(6,18,28,0.1)",
          "rgba(8,26,40,0.24)",
          "rgba(5,20,36,0.62)",
        ];
      }
      return isNight
        ? ["rgba(4,14,24,0)", "rgba(6,18,30,0.14)", "rgba(4,14,26,0.66)"]
        : ["rgba(6,20,30,0.04)", "rgba(8,26,38,0.14)", "rgba(5,22,36,0.52)"];
    }
    if (condition === "rain" && thunderMode) {
      return [
        "rgba(6,18,28,0.12)",
        "rgba(8,26,40,0.32)",
        "rgba(4,18,32,0.78)",
      ];
    }
    return ["rgba(5,16,26,0)", "rgba(6,22,34,0.2)", "rgba(4,16,28,0.88)"];
  }, [
    condition,
    isNight,
    sheetLightningLook,
    overcastDay,
    heavyOvercastDay,
    thunderMode,
    cloudyDarkDay,
  ]);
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
          start={SKY_GRADIENT_AXIS.start}
          end={SKY_GRADIENT_AXIS.end}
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
          start={SKY_GRADIENT_AXIS.start}
          end={SKY_GRADIENT_AXIS.end}
          style={StyleSheet.absoluteFill}
        />
        {/* Fork lightning + sky flash — Thunder preview uses intracloud sheet only. */}
        {showForkLightning ? <ThunderLightningLayer /> : null}
        <LinearGradient
          colors={bottomShade}
          locations={[0, 0.55, 1]}
          start={SKY_GRADIENT_AXIS.start}
          end={SKY_GRADIENT_AXIS.end}
          style={StyleSheet.absoluteFill}
        />
        {isNight ? <NightStarsLayer /> : null}
        <WeatherAtmosphere
          condition={condition}
          rainScrollMs={rainScrollMs}
          rainVisualWeight={atmosphere.rainVisualWeight}
        />
        {condition === "haze" ||
        thunderMode ||
        condition === "rain" ||
        sheetLightningLook ? (
          <CloudSmokeLayer
            darkMode={isNight || cloudyDarkMode || thunderMode}
            densityBoost={
              lightningPreview
                ? 1.78
                : thunderstormPreview
                  ? 1.72
                  : thunderMutedPreview
                  ? 1.48
                  : thunderMode
                    ? 1.38
                    : condition === "rain" && !thunderMode
                      ? 1.14
                      : cloudyDarkMode
                        ? 1.2
                        : cloudyPlusMode
                          ? 1.34
                          : cloudyPreviewMode
                            ? 1.12
                            : 1
            }
            deckTint={
              sheetLightningLook
                ? "deep"
                : (cloudyDarkMode || cloudyPlusMode) &&
                    (condition === "haze" || thunderMode || condition === "rain")
                  ? "deep"
                  : "normal"
            }
            dramaticStorm={stormThunderSky}
            intracloudFlashStrength={
              thunderMutedPreview ? ("subtle" as const) : ("full" as const)
            }
            intracloudLightning={sheetLightningLook}
            overcastDay={overcastDay}
            heavyOvercast={
              heavyOvercastDay || thunderMode || sheetLightningLook
            }
          />
        ) : null}
        {children}
      </View>
    </RainAtmosphereContext.Provider>
  );
}

/** Sky washes must stay strictly vertical so stacked layers never read as left/right bands at night. */
const SKY_GRADIENT_AXIS = {
  start: { x: 0.5, y: 0 } as const,
  end: { x: 0.5, y: 1 } as const,
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: OpenAqiTokens.color.canvas,
  },
});
