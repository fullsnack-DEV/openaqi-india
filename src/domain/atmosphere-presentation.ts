/**
 * Live atmosphere mapping: Open-Meteo (WMO weather_code + optional cloud_cover) →
 * visuals (rain, thunder lightning, cloud deck density). Preview chips override when
 * mode !== "auto" via {@link resolveDisplayWeatherCondition}.
 *
 * WMO codes (Open-Meteo): https://open-meteo.com/en/docs
 * - 0–3: clear → overcast
 * - 45, 48: fog
 * - 51–67: drizzle/rain
 * - 71–77: snow
 * - 80–82: rain showers
 * - 85–86: snow showers
 * - 95–99: thunderstorm (rain + lightning in-app)
 */

import type { OpenMeteoForecastResponse } from "@/api/openMeteoClient";
import type { WeatherCondition } from "@/domain/types";
import {
  type AtmospherePreviewMode,
  resolveDisplayWeatherCondition,
} from "@/store/atmosphere-preview";

export type CloudDeckPreset = "default" | "heavy" | "dark";

/** Base rain loop duration; must match `ATMOSPHERE_RAIN_MS` in rain-atmosphere-constants. */
const RAIN_SCROLL_BASE_MS = 2600;

/** Resolved backdrop + effects for one frame (live and/or preview). */
export type AtmospherePresentation = {
  condition: WeatherCondition;
  /** Storm lightning layer + thunder rain styling */
  showThunder: boolean;
  /** Cloud smoke styling when haze/rain/thunder layers draw clouds */
  cloudDeck: CloudDeckPreset;
  /** Scales rain streak opacity (live precip / preview). */
  rainVisualWeight: number;
  /** Vertical scroll period for rain layer (ms); shorter = faster fall. */
  rainScrollMs: number;
};

const WMO_THUNDER_MIN = 95;
const WMO_THUNDER_MAX = 99;

function cloudDeckFromOpenMeteoCurrent(
  cur: NonNullable<OpenMeteoForecastResponse["current"]>,
  thunder: boolean,
): CloudDeckPreset {
  const code = cur.weather_code ?? 0;
  const cc = cur.cloud_cover;
  const night = cur.is_day === 0;

  if (thunder) {
    return "heavy";
  }

  if (code === 3 || code === 45 || code === 48) {
    return night ? "dark" : "heavy";
  }

  if (code === 2) {
    if (cc != null && cc >= 72) {
      return "heavy";
    }
    if (cc != null && cc >= 50) {
      return "default";
    }
    return "default";
  }

  if (cc != null) {
    if (cc >= 88) {
      return night ? "dark" : "heavy";
    }
    if (cc >= 62) {
      return "heavy";
    }
  }

  return "default";
}

function mmPrecip(
  cur: NonNullable<OpenMeteoForecastResponse["current"]>,
): number {
  return Math.max(cur.precipitation ?? 0, cur.rain ?? 0);
}

/**
 * Heavier / thunder → brighter streaks and slightly faster scroll from Open-Meteo mm.
 */
export function liveRainVisualSignals(
  openMeteo: OpenMeteoForecastResponse | undefined,
  thunder: boolean,
): { visualWeight: number; scrollMs: number } {
  const cur = openMeteo?.current;
  if (!cur) {
    return {
      visualWeight: thunder ? 0.94 : 0.82,
      scrollMs: thunder ? Math.round(RAIN_SCROLL_BASE_MS * 0.88) : RAIN_SCROLL_BASE_MS,
    };
  }
  const mm = mmPrecip(cur);
  const visualWeight = thunder
    ? Math.min(1.08, 0.72 + Math.log1p(mm * 3) * 0.18)
    : Math.min(1.05, 0.52 + Math.log1p(mm * 4) * 0.24);
  const clampedVw = Math.max(thunder ? 0.88 : 0.5, visualWeight);
  const speedBoost = Math.min(0.34, mm * 0.026 + (thunder ? 0.09 : 0));
  const scrollMs = Math.round(RAIN_SCROLL_BASE_MS * (1 - speedBoost));
  return { visualWeight: clampedVw, scrollMs };
}

/** Signals derived only from API (preview-independent). */
export function liveAtmosphereSignals(
  data: OpenMeteoForecastResponse | undefined,
): { thunder: boolean; cloudDeck: CloudDeckPreset } {
  const cur = data?.current;
  if (!cur) {
    return { thunder: false, cloudDeck: "default" };
  }
  const code = cur.weather_code ?? 0;
  const thunder = code >= WMO_THUNDER_MIN && code <= WMO_THUNDER_MAX;
  const cloudDeck = cloudDeckFromOpenMeteoCurrent(cur, thunder);
  return { thunder, cloudDeck };
}

/**
 * Final presentation: merged station+API condition → chip override → live thunder/deck in Auto.
 */
export function buildAtmospherePresentation(
  mergedInferredCondition: WeatherCondition,
  openMeteo: OpenMeteoForecastResponse | undefined,
  mode: AtmospherePreviewMode,
): AtmospherePresentation {
  const condition = resolveDisplayWeatherCondition(
    mergedInferredCondition,
    mode,
  );
  const live = liveAtmosphereSignals(openMeteo);
  const liveRain = liveRainVisualSignals(openMeteo, live.thunder);

  if (mode !== "auto") {
    let cloudDeck: CloudDeckPreset = "default";
    if (mode === "cloudy-dark") {
      cloudDeck = "dark";
    } else if (mode === "cloudy-plus") {
      cloudDeck = "heavy";
    } else if (mode === "cloudy") {
      cloudDeck = "default";
    } else if (mode === "lightning") {
      cloudDeck = "heavy";
    } else if (mode === "thunderstorm") {
      cloudDeck = "heavy";
    }

    const rainLike = condition === "rain";
    let rainVisualWeight = 1;
    let rainScrollMs = RAIN_SCROLL_BASE_MS;
    if (rainLike) {
      if (mode === "thunder" || mode === "thunderstorm") {
        rainVisualWeight = 0.98;
        rainScrollMs = Math.round(RAIN_SCROLL_BASE_MS * 0.84);
      } else if (mode === "rain") {
        rainVisualWeight = 0.9;
        rainScrollMs = Math.round(RAIN_SCROLL_BASE_MS * 0.92);
      }
    }

    return {
      condition,
      showThunder: mode === "thunder" || mode === "thunderstorm",
      cloudDeck,
      rainVisualWeight,
      rainScrollMs,
    };
  }

  return {
    condition,
    showThunder: live.thunder,
    cloudDeck: live.cloudDeck,
    rainVisualWeight: condition === "rain" ? liveRain.visualWeight : 1,
    rainScrollMs: condition === "rain" ? liveRain.scrollMs : RAIN_SCROLL_BASE_MS,
  };
}
