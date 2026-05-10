import { create } from "zustand";

import { WeatherCondition } from "@/domain/types";

export type AtmospherePreviewMode =
  | "auto"
  | "cloudy"
  | "cloudy-plus"
  | "cloudy-dark"
  | "lightning"
  | "thunder"
  | "thunderstorm"
  | "rain"
  | "summer"
  | "winter"
  | "sun";

type AtmospherePreviewState = {
  mode: AtmospherePreviewMode;
  /** Simulates night gradients + veil regardless of sun position. */
  forceNightPreview: boolean;
  /** Forces day gradients even when local time is night. */
  forceDayPreview: boolean;
  setMode: (mode: AtmospherePreviewMode) => void;
  setForceNightPreview: (value: boolean) => void;
  setForceDayPreview: (value: boolean) => void;
};

export const useAtmospherePreviewStore = create<AtmospherePreviewState>((set) => ({
  mode: "auto",
  forceNightPreview: false,
  forceDayPreview: false,
  setMode: (mode) => set({ mode }),
  setForceNightPreview: (forceNightPreview) =>
    set((state) => ({
      forceDayPreview: forceNightPreview ? false : state.forceDayPreview,
      forceNightPreview,
    })),
  setForceDayPreview: (forceDayPreview) =>
    set((state) => ({
      forceDayPreview,
      forceNightPreview: forceDayPreview ? false : state.forceNightPreview,
    })),
}));

export function resolveDisplayWeatherCondition(
  inferred: WeatherCondition,
  mode: AtmospherePreviewMode,
): WeatherCondition {
  if (mode === "auto") {
    return inferred;
  }
  if (mode === "rain") {
    return "rain";
  }
  if (mode === "cloudy") {
    return "haze";
  }
  if (mode === "cloudy-plus") {
    return "haze";
  }
  if (mode === "cloudy-dark") {
    return "haze";
  }
  if (mode === "lightning") {
    return "haze";
  }
  if (mode === "thunder") {
    return "rain";
  }
  if (mode === "thunderstorm") {
    return "rain";
  }
  if (mode === "summer") {
    return "heat";
  }
  if (mode === "winter") {
    return "snow";
  }
  if (mode === "sun") {
    return "clear";
  }
  return inferred;
}
