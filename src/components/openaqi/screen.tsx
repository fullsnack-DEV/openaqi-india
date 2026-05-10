import { PropsWithChildren } from "react";
import {
  ScrollView,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { WeatherBackdrop } from "./weather-backdrop";

import type { AtmospherePresentation } from "@/domain/atmosphere-presentation";
import type { AqiCategory } from "@/domain/types";

type ScreenProps = PropsWithChildren<{
  atmosphere: AtmospherePresentation;
  style?: StyleProp<ViewStyle>;
  /** When false, children manage their own scroll (e.g. FlatList). Default true. */
  scrollable?: boolean;
  aqiCategory?: AqiCategory | null;
  tempCelsius?: number | null;
  latitude?: number | null;
  longitude?: number | null;
}>;

export function Screen({
  children,
  atmosphere,
  style,
  scrollable = true,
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
      <SafeAreaView style={styles.safe}>
        {scrollable ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            style={styles.scroll}
            contentContainerStyle={[styles.scrollContent, style]}
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.noScroll, style]}>{children}</View>
        )}
      </SafeAreaView>
    </WeatherBackdrop>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    paddingHorizontal: 22,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  noScroll: {
    flex: 1,
  },
});
