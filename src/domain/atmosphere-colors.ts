import type { AqiCategory, WeatherCondition } from "./types";

const BASE_GRADIENTS: Record<WeatherCondition, [string, string, string, string]> = {
  clear: ["#c99845", "#79642f", "#0d3337", "#061116"],
  haze: ["#8bc3e8", "#5f97c2", "#2a5f87", "#0c2436"],
  rain: ["#39536a", "#21656e", "#10313b", "#061116"],
  snow: ["#cddce5", "#6f8fa3", "#173444", "#061116"],
  heat: ["#d47431", "#9a4a2e", "#123338", "#061116"],
  wind: ["#338a7b", "#7f8540", "#0c3a3d", "#061116"],
};

const CATEGORY_ACCENT: Record<AqiCategory, string> = {
  Good: "#2a8f6a",
  Satisfactory: "#6fb04a",
  Moderate: "#c9a02e",
  Poor: "#d4652a",
  "Very Poor": "#c43d52",
  Severe: "#7a1244",
};

const CATEGORY_BLEND: Record<AqiCategory, number> = {
  Good: 0.14,
  Satisfactory: 0.16,
  Moderate: 0.2,
  Poor: 0.24,
  "Very Poor": 0.28,
  Severe: 0.32,
};

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const h = hex.replace("#", "").trim();
  if (h.length !== 6) {
    return null;
  }
  const n = Number.parseInt(h, 16);
  if (Number.isNaN(n)) {
    return null;
  }
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function rgbToHex(r: number, g: number, b: number): string {
  const to = (v: number) => v.toString(16).padStart(2, "0");
  return `#${to(Math.round(r))}${to(Math.round(g))}${to(Math.round(b))}`;
}

function hexToRgba(hex: string, alpha: number): string {
  const rgb = hexToRgb(hex);
  if (!rgb) {
    return `rgba(255,255,255,${alpha})`;
  }
  return `rgba(${rgb.r},${rgb.g},${rgb.b},${alpha})`;
}

function mixHex(colorA: string, colorB: string, t: number): string {
  const rgbA = hexToRgb(colorA);
  const rgbB = hexToRgb(colorB);
  if (!rgbA || !rgbB) {
    return colorA;
  }
  const u = Math.max(0, Math.min(1, t));
  return rgbToHex(
    rgbA.r + (rgbB.r - rgbA.r) * u,
    rgbA.g + (rgbB.g - rgbA.g) * u,
    rgbA.b + (rgbB.b - rgbA.b) * u,
  );
}

/** Cooler / warmer anchors blended from station temperature (°C). */
function tempShift(
  stops: [string, string, string, string],
  tempC: number | null | undefined,
): [string, string, string, string] {
  if (tempC == null || Number.isNaN(tempC)) {
    return stops;
  }
  const t = Math.max(-1, Math.min(1, (tempC - 21) / 22));
  if (Math.abs(t) < 0.08) {
    return stops;
  }
  const cold = "#3d6f82";
  const warm = "#c76d32";
  const k = Math.abs(t) * 0.18;
  if (t < 0) {
    return [
      mixHex(stops[0], cold, k * 0.9),
      mixHex(stops[1], cold, k * 0.75),
      mixHex(stops[2], cold, k * 0.45),
      stops[3],
    ];
  }
  return [
    mixHex(stops[0], warm, k * 0.85),
    mixHex(stops[1], warm, k * 0.65),
    mixHex(stops[2], warm, k * 0.35),
    stops[3],
  ];
}

function aqiShift(
  stops: [string, string, string, string],
  category: AqiCategory | null | undefined,
): [string, string, string, string] {
  if (!category) {
    return stops;
  }
  const accent = CATEGORY_ACCENT[category];
  const w = CATEGORY_BLEND[category];
  return [
    mixHex(stops[0], accent, w),
    mixHex(stops[1], accent, w * 0.92),
    mixHex(stops[2], accent, w * 0.55),
    stops[3],
  ];
}

export type AtmospherePalette = {
  base: [string, string, string, string];
  /** Soft pair for the moving gradient veil (Expo LinearGradient + Reanimated). */
  sheen: [string, string];
};

/** Near-black so night skies read as sky, not teal UI chrome. */
const NIGHT_INK = "#010308";

function nightifyBase(
  stops: [string, string, string, string],
  strength: number,
): [string, string, string, string] {
  const t = Math.max(0, Math.min(1, strength));
  return [
    mixHex(stops[0], NIGHT_INK, t * 0.72),
    mixHex(stops[1], NIGHT_INK, t * 0.78),
    mixHex(stops[2], NIGHT_INK, t * 0.84),
    mixHex(stops[3], NIGHT_INK, t * 0.55),
  ];
}

export function buildAtmospherePalette(
  condition: WeatherCondition,
  aqiCategory?: AqiCategory | null,
  tempCelsius?: number | null,
  options?: { isNight?: boolean },
): AtmospherePalette {
  const raw = BASE_GRADIENTS[condition];
  /** At night, skip cold/warm temp tint — it pushes teal and fights a black sky. */
  let base = tempShift(
    [...raw] as [string, string, string, string],
    options?.isNight ? null : tempCelsius,
  );
  base = aqiShift(base, aqiCategory ?? null);

  if (options?.isNight) {
    base = nightifyBase(base, 1);
  }

  const sheenA = mixHex(base[0], base[1], 0.45);
  const sheenB = mixHex(base[1], base[2], 0.5);
  const sheenInk = mixHex(sheenA, NIGHT_INK, options?.isNight ? 0.55 : 0);
  const sheenInk2 = mixHex(sheenB, NIGHT_INK, options?.isNight ? 0.5 : 0);

  return {
    base,
    sheen: [
      hexToRgba(sheenInk, options?.isNight ? 0.11 : 0.2),
      hexToRgba(sheenInk2, options?.isNight ? 0.05 : 0.1),
    ],
  };
}
