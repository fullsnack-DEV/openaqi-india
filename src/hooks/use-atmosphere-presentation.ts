import { useMemo } from "react";

import type { OpenMeteoForecastResponse } from "@/api/openMeteoClient";
import {
  buildAtmospherePresentation,
  type AtmospherePresentation,
} from "@/domain/atmosphere-presentation";
import type { WeatherCondition } from "@/domain/types";
import { useAtmospherePreviewStore } from "@/store/atmosphere-preview";

/**
 * Merges Open-Meteo live signals with preview chip selection.
 * Pass {@link mergeAtmosphereCondition} output as `mergedCondition`.
 */
export function useAtmospherePresentation(
  mergedCondition: WeatherCondition,
  openMeteo: OpenMeteoForecastResponse | undefined,
): AtmospherePresentation {
  const mode = useAtmospherePreviewStore((s) => s.mode);
  return useMemo(
    () => buildAtmospherePresentation(mergedCondition, openMeteo, mode),
    [mergedCondition, openMeteo, mode],
  );
}
