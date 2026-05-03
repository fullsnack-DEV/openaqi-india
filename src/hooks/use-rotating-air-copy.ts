import { useEffect, useMemo, useState } from "react";

import { getAirCopyList, type AirCopy } from "@/domain/air-copy";
import type { AqiCategory, WeatherCondition } from "@/domain/types";

const DEFAULT_INTERVAL_MS = 9000;

/**
 * Cycles through curated air-quality hero lines for (weather × AQI category).
 * Copy is generated locally — there is no stable public API for poetic air headlines;
 * CPCB/WAQI supply indices only; phrases stay on-device for reliability and privacy.
 */
export function useRotatingAirCopy(
  condition: WeatherCondition,
  category: AqiCategory | undefined,
  intervalMs: number = DEFAULT_INTERVAL_MS,
): AirCopy {
  const variants = useMemo(
    () => getAirCopyList(condition, category),
    [condition, category],
  );

  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [condition, category]);

  useEffect(() => {
    if (variants.length <= 1) {
      return;
    }
    const id = setInterval(() => {
      setIndex((i) => (i + 1) % variants.length);
    }, intervalMs);
    return () => clearInterval(id);
  }, [variants, intervalMs]);

  return variants[index % variants.length] ?? variants[0];
}
