import { PropsWithChildren } from "react";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { WeatherBackdrop } from "./weather-backdrop";

import type { AtmospherePresentation } from "@/domain/atmosphere-presentation";
import type { AqiCategory } from "@/domain/types";

type ScreenProps = PropsWithChildren<{
  atmosphere: AtmospherePresentation;
  style?: StyleProp<ViewStyle>;
  aqiCategory?: AqiCategory | null;
  tempCelsius?: number | null;
  latitude?: number | null;
  longitude?: number | null;
}>;

export function Screen({
  children,
  atmosphere,
  style,
  aqiCategory,
  tempCelsius,
  latitude,
  longitude,
}: ScreenProps) {
  return (
    <WeatherBackdrop
      aqiCategory={aqiCategory}
      atmosphere={atmosphere}
      latitude={latitude}
      longitude={longitude}
      tempCelsius={tempCelsius}
    >
      <SafeAreaView style={[styles.safe, style]}>{children}</SafeAreaView>
    </WeatherBackdrop>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingHorizontal: 22,
  },
});
