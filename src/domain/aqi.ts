import {
    AqiBreakPoint,
    AqiCategory,
    AqiResult,
    ExposureSegment,
    PollutantKey,
    StationReading,
    StationSample,
    WeatherCondition,
} from "./types";

const CATEGORY_COLORS: Record<AqiCategory, string> = {
  Good: "#35d67a",
  Satisfactory: "#a8df3f",
  Moderate: "#f7c948",
  Poor: "#ff8a2a",
  "Very Poor": "#e84b5f",
  Severe: "#9d174d",
};

const HEALTH_COPY: Record<AqiCategory, string> = {
  Good: "Great air for outdoor plans.",
  Satisfactory: "Comfortable for most people.",
  Moderate: "Keep intense outdoor activity short.",
  Poor: "Reduce long outdoor exposure.",
  "Very Poor": "Move workouts indoors today.",
  Severe: "Avoid outdoor exposure if possible.",
};

export const POLLUTANT_LABELS: Record<PollutantKey, string> = {
  pm25: "PM2.5",
  pm10: "PM10",
  no2: "NO2",
  so2: "SO2",
  co: "CO",
  o3: "O3",
  nh3: "NH3",
  nox: "NOx",
};

type BreakpointTuple = [number, number, number, number, AqiCategory];

function toBreakpoints(rows: BreakpointTuple[]) {
  return rows.map(toBreakpoint);
}

const BREAKPOINTS: Partial<Record<PollutantKey, AqiBreakPoint[]>> = {
  pm25: toBreakpoints([
    [0, 30, 0, 50, "Good"],
    [31, 60, 51, 100, "Satisfactory"],
    [61, 90, 101, 200, "Moderate"],
    [91, 120, 201, 300, "Poor"],
    [121, 250, 301, 400, "Very Poor"],
    [251, 500, 401, 500, "Severe"],
  ]),
  pm10: toBreakpoints([
    [0, 50, 0, 50, "Good"],
    [51, 100, 51, 100, "Satisfactory"],
    [101, 250, 101, 200, "Moderate"],
    [251, 350, 201, 300, "Poor"],
    [351, 430, 301, 400, "Very Poor"],
    [431, 600, 401, 500, "Severe"],
  ]),
  no2: toBreakpoints([
    [0, 40, 0, 50, "Good"],
    [41, 80, 51, 100, "Satisfactory"],
    [81, 180, 101, 200, "Moderate"],
    [181, 280, 201, 300, "Poor"],
    [281, 400, 301, 400, "Very Poor"],
    [401, 600, 401, 500, "Severe"],
  ]),
  so2: toBreakpoints([
    [0, 40, 0, 50, "Good"],
    [41, 80, 51, 100, "Satisfactory"],
    [81, 380, 101, 200, "Moderate"],
    [381, 800, 201, 300, "Poor"],
    [801, 1600, 301, 400, "Very Poor"],
    [1601, 2000, 401, 500, "Severe"],
  ]),
  co: toBreakpoints([
    [0, 1, 0, 50, "Good"],
    [1.1, 2, 51, 100, "Satisfactory"],
    [2.1, 10, 101, 200, "Moderate"],
    [10.1, 17, 201, 300, "Poor"],
    [17.1, 34, 301, 400, "Very Poor"],
    [34.1, 50, 401, 500, "Severe"],
  ]),
  o3: toBreakpoints([
    [0, 50, 0, 50, "Good"],
    [51, 100, 51, 100, "Satisfactory"],
    [101, 168, 101, 200, "Moderate"],
    [169, 208, 201, 300, "Poor"],
    [209, 748, 301, 400, "Very Poor"],
    [749, 1000, 401, 500, "Severe"],
  ]),
  nh3: toBreakpoints([
    [0, 200, 0, 50, "Good"],
    [201, 400, 51, 100, "Satisfactory"],
    [401, 800, 101, 200, "Moderate"],
    [801, 1200, 201, 300, "Poor"],
    [1201, 1800, 301, 400, "Very Poor"],
    [1801, 2400, 401, 500, "Severe"],
  ]),
};

function toBreakpoint(row: BreakpointTuple): AqiBreakPoint {
  const [concentrationLow, concentrationHigh, indexLow, indexHigh, category] =
    row;
  return { concentrationLow, concentrationHigh, indexLow, indexHigh, category };
}

function getSubIndex(key: PollutantKey, concentration?: number | null) {
  if (concentration == null || Number.isNaN(concentration)) {
    return null;
  }

  const ranges = BREAKPOINTS[key];
  if (!ranges) {
    return null;
  }

  const range =
    ranges.find(
      (item) =>
        concentration >= item.concentrationLow &&
        concentration <= item.concentrationHigh,
    ) ?? ranges[ranges.length - 1];
  const value =
    ((range.indexHigh - range.indexLow) /
      (range.concentrationHigh - range.concentrationLow)) *
      (concentration - range.concentrationLow) +
    range.indexLow;

  return {
    value: Math.min(500, Math.max(0, Math.round(value))),
    category: range.category,
  };
}

export function calculateAqi(
  reading: StationReading | StationSample | null | undefined,
): AqiResult | null {
  if (!reading) {
    return null;
  }

  const candidates = (Object.keys(POLLUTANT_LABELS) as PollutantKey[])
    .map((key) => {
      const subIndex = getSubIndex(key, reading[key]);
      return subIndex ? { ...subIndex, pollutant: key } : null;
    })
    .filter(Boolean) as {
    value: number;
    category: AqiCategory;
    pollutant: PollutantKey;
  }[];

  const worst = candidates.reduce<{
    value: number;
    category: AqiCategory;
    pollutant: PollutantKey;
  } | null>(
    (current, next) =>
      !current || next.value > current.value ? next : current,
    null,
  );

  if (!worst) {
    return null;
  }

  return {
    value: worst.value,
    category: worst.category,
    color: CATEGORY_COLORS[worst.category],
    pollutant: worst.pollutant,
    label: POLLUTANT_LABELS[worst.pollutant],
    message: HEALTH_COPY[worst.category],
  };
}

export function getStationName(station?: StationReading | null) {
  return (
    station?.name ??
    station?.station_name ??
    station?.location_name ??
    "Unknown station"
  );
}

export function isStale(lastSeen?: string) {
  if (!lastSeen) {
    return true;
  }
  return Date.now() - new Date(lastSeen).getTime() > 3 * 60 * 60 * 1000;
}

/**
 * Maps station telemetry → backdrop + particles. OpenAQ feeds expose
 * **temperature, humidity, wind speed** on many monitors — not a dedicated
 * weather-condition code or precipitation, so rain/snow here are **visual hints**
 * from humidity + temperature + wind (snow ≈ cold air).
 */
export function inferWeatherCondition(
  station?: StationReading | null,
): WeatherCondition {
  if (!station) {
    return "haze";
  }

  const ws = station.ws ?? 0;
  const temp = station.temp;
  const humid = station.humid;

  if (ws >= 10) {
    return "wind";
  }

  if ((temp ?? 0) >= 35) {
    return "heat";
  }

  if (temp != null && temp <= 8) {
    return "snow";
  }

  if (
    humid != null &&
    humid >= 80 &&
    temp != null &&
    temp > 9 &&
    temp < 33 &&
    ws < 11
  ) {
    return "rain";
  }

  if (ws >= 6.5) {
    return "wind";
  }

  if (
    temp != null &&
    temp >= 16 &&
    temp <= 32 &&
    (humid ?? 70) < 76 &&
    ws < 5.5
  ) {
    return "clear";
  }

  return "haze";
}

export function buildExposureSegments(
  samples: StationSample[],
): ExposureSegment[] {
  const totals = samples.reduce(
    (acc, sample) => {
      const aqi = calculateAqi(sample);
      if (!aqi) {
        return acc;
      }
      const bucket =
        aqi.value <= 100 ? "Clean" : aqi.value <= 200 ? "Caution" : "Poor";
      acc[bucket] += 15;
      return acc;
    },
    { Clean: 0, Caution: 0, Poor: 0 },
  );

  return [
    { label: "Clean", minutes: totals.Clean, color: "#35d67a" },
    { label: "Caution", minutes: totals.Caution, color: "#f7c948" },
    { label: "Poor", minutes: totals.Poor, color: "#ff6b35" },
  ];
}

export function formatDuration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hours === 0) {
    return `${mins}m`;
  }
  return `${hours}h ${mins}m`;
}

export function distanceKm(
  a: { lat: number; lon: number },
  b: { lat: number; lon: number },
) {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const radius = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * radius * Math.asin(Math.sqrt(h));
}
