import { create } from "zustand";

import { WeatherCondition } from "@/domain/types";

export type AtmospherePreviewMode =
  | "auto"
  | "rain"
  | "summer"
  | "winter"
  | "sun";

type AtmospherePreviewState = {
  mode: AtmospherePreviewMode;
  /** Simulates night gradients + veil regardless of sun position. */
  forceNightPreview: boolean;
  setMode: (mode: AtmospherePreviewMode) => void;
  setForceNightPreview: (value: boolean) => void;
};

export const useAtmospherePreviewStore = create<AtmospherePreviewState>((set) => ({
  mode: "auto",
  forceNightPreview: false,
  setMode: (mode) => set({ mode }),
  setForceNightPreview: (forceNightPreview) => set({ forceNightPreview }),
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
