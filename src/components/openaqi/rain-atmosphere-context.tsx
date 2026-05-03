import { createContext, useContext } from "react";
import type { SharedValue } from "react-native-reanimated";

export type RainAtmosphereSync = {
  /** Same scroll as full-screen `RainLayer` (0 → screen height loop). */
  scroll: SharedValue<number>;
  screenWidth: number;
  screenHeight: number;
};

export const RainAtmosphereContext = createContext<RainAtmosphereSync | null>(
  null,
);

export function useRainAtmosphereSync(): RainAtmosphereSync | null {
  return useContext(RainAtmosphereContext);
}
