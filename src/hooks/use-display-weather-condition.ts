import { WeatherCondition } from "@/domain/types";
import { resolveDisplayWeatherCondition, useAtmospherePreviewStore } from "@/store/atmosphere-preview";

export function useDisplayWeatherCondition(inferred: WeatherCondition): WeatherCondition {
  const mode = useAtmospherePreviewStore((s) => s.mode);
  return resolveDisplayWeatherCondition(inferred, mode);
}
