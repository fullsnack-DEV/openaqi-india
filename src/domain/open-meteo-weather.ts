import type { OpenMeteoForecastResponse } from "@/api/openMeteoClient";

import { inferWeatherCondition } from "./aqi";
import type { StationReading, WeatherCondition } from "./types";

/** Strong breeze — m/s (Open-Meteo with wind_speed_unit=ms). */
const WIND_STRONG_MS = 10.5;
const RAIN_PRESENT_MM = 0.05;

function precipConditionFromCode(code: number): WeatherCondition | null {
  if (
    code === 71 ||
    code === 73 ||
    code === 75 ||
    code === 77 ||
    code === 85 ||
    code === 86
  ) {
    return "snow";
  }
  if (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82) ||
    (code >= 95 && code <= 99)
  ) {
    return "rain";
  }
  return null;
}

function precipConditionFromCurrent(
  current: NonNullable<OpenMeteoForecastResponse["current"]>,
): WeatherCondition | null {
  const fromCode = precipConditionFromCode(current.weather_code);
  if (fromCode) {
    return fromCode;
  }

  // API rain/precip catches light/sudden showers even if weather code lags.
  const rainMm = current.rain ?? 0;
  const precipMm = current.precipitation ?? 0;
  if (rainMm >= RAIN_PRESENT_MM || precipMm >= RAIN_PRESENT_MM) {
    return "rain";
  }
  return null;
}

function isFairSkyCode(code: number) {
  return code >= 0 && code <= 3;
}

/**
 * Maps Open-Meteo current payload (WMO code + wind). Does not apply heat —
 * {@link mergeAtmosphereCondition} handles heat vs precip priority.
 */
export function weatherConditionFromOpenMeteo(
  data: OpenMeteoForecastResponse,
): WeatherCondition {
  const cur = data.current;
  if (!cur) {
    return "haze";
  }

  const code = cur.weather_code;
  const wind = cur.wind_speed_10m ?? 0;

  const precip = precipConditionFromCurrent(cur);
  if (precip) {
    return precip;
  }

  if (wind >= WIND_STRONG_MS && isFairSkyCode(code)) {
    return "wind";
  }

  if (code === 0 || code === 1) {
    return "clear";
  }

  if (code === 2 || code === 3 || code === 45 || code === 48) {
    return "haze";
  }

  if (isFairSkyCode(code) && wind >= 6.5) {
    return "wind";
  }

  return "haze";
}

/**
 * Open-Meteo (WMO) when available; station inference as fallback. Heatwave uses
 * station or API temperature; rain/snow from the API beats a hot station reading.
 */
export function mergeAtmosphereCondition(
  station: StationReading | null | undefined,
  openMeteo: OpenMeteoForecastResponse | undefined,
): WeatherCondition {
  if (!openMeteo?.current) {
    return inferWeatherCondition(station);
  }

  const cur = openMeteo.current;
  const precip = precipConditionFromCurrent(cur);
  if (precip) {
    return precip;
  }

  const hot =
    (station?.temp ?? 0) >= 35 || (cur.temperature_2m ?? 0) >= 35;
  if (hot) {
    return "heat";
  }

  return weatherConditionFromOpenMeteo(openMeteo);
}
