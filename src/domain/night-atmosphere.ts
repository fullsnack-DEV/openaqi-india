import SunCalc from "suncalc";

const RAD_TO_DEG = 180 / Math.PI;

/** Sun below ~civil twilight → treat as “night” for darker gradients. */
const NIGHT_ALTITUDE_DEG = -5;

/**
 * True when the local sun is low enough for a night-style backdrop.
 * With station coordinates, uses sun altitude; otherwise device local clock
 * (roughly 19:15–05:45).
 */
export function isNighttime(
  latitude?: number | null,
  longitude?: number | null,
  now: Date = new Date(),
): boolean {
  if (
    latitude != null &&
    longitude != null &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180
  ) {
    const { altitude } = SunCalc.getPosition(now, latitude, longitude);
    return altitude * RAD_TO_DEG < NIGHT_ALTITUDE_DEG;
  }

  const minutes = now.getHours() * 60 + now.getMinutes();
  const start = 19 * 60 + 15;
  const end = 5 * 60 + 45;
  return minutes >= start || minutes < end;
}
