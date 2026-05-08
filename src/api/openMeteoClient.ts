/**
 * Open-Meteo — free tier, no key required for non-commercial use.
 * @see https://open-meteo.com/en/docs
 */

export type OpenMeteoCurrent = {
  time: string;
  interval?: number;
  weather_code: number;
  is_day?: number;
  /** 0–100 % total cloud cover when requested */
  cloud_cover?: number;
  /** mm (last hour) */
  precipitation?: number;
  /** mm (last hour) */
  rain?: number;
  temperature_2m?: number;
  relative_humidity_2m?: number;
  /** m/s when wind_speed_unit=ms */
  wind_speed_10m?: number;
};

export type OpenMeteoForecastResponse = {
  latitude: number;
  longitude: number;
  current?: OpenMeteoCurrent;
};

const BASE = "https://api.open-meteo.com/v1/forecast";

export async function fetchOpenMeteoCurrent(
  lat: number,
  lon: number,
): Promise<OpenMeteoForecastResponse> {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current:
      "weather_code,is_day,cloud_cover,precipitation,rain,temperature_2m,relative_humidity_2m,wind_speed_10m",
    wind_speed_unit: "ms",
  });
  const url = `${BASE}?${params.toString()}`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Open-Meteo failed: ${response.status}`);
  }
  return (await response.json()) as OpenMeteoForecastResponse;
}
