import { useEffect, useState } from "react";

import { isNighttime } from "@/domain/night-atmosphere";
import { useAtmospherePreviewStore } from "@/store/atmosphere-preview";

/**
 * Re-evaluates about once a minute so sunset/sunrise transitions update without
 * leaving the screen. More tab “Night” preview forces night visuals.
 */
export function useIsNight(
  latitude?: number | null,
  longitude?: number | null,
): boolean {
  const forceDay = useAtmospherePreviewStore((s) => s.forceDayPreview);
  const forceNight = useAtmospherePreviewStore((s) => s.forceNightPreview);

  const [night, setNight] = useState(() =>
    forceNight ? true : forceDay ? false : isNighttime(latitude, longitude),
  );

  useEffect(() => {
    if (forceNight) {
      setNight(true);
      return;
    }
    if (forceDay) {
      setNight(false);
      return;
    }
    const tick = () => {
      setNight(isNighttime(latitude, longitude));
    };
    tick();
    const id = setInterval(tick, 60_000);
    return () => clearInterval(id);
  }, [latitude, longitude, forceDay, forceNight]);

  return night;
}
