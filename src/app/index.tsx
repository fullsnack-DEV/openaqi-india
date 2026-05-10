import { Bell, CheckCircle2, MapPin } from "lucide-react-native";
import { useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import {
    useCurrentLocationQuery,
    useLast24hQuery,
    useLatestStationsQuery,
    useNearestStation,
    useOpenMeteoCurrentQuery,
} from "@/api/queries";
import { AnimatedHeroCopy } from "@/components/openaqi/animated-hero-copy";
import { AppText } from "@/components/openaqi/app-text";
import { AqiNumber } from "@/components/openaqi/aqi-number";
import { MiniExposureSummary } from "@/components/openaqi/exposure-timeline";
import { Screen } from "@/components/openaqi/screen";
import { OpenAqiTokens } from "@/constants/theme";
import {
    buildExposureSegments,
    calculateAqi,
    getStationName,
    isStale,
} from "@/domain/aqi";
import { mergeAtmosphereCondition } from "@/domain/open-meteo-weather";
import { useAtmospherePresentation } from "@/hooks/use-atmosphere-presentation";
import { useIsNight } from "@/hooks/use-is-night";
import { useRotatingAirCopy } from "@/hooks/use-rotating-air-copy";
import { useAtmospherePreviewStore } from "@/store/atmosphere-preview";

const DAY_CLOUD_TEXT_COLOR = "#122a3a";

export default function NearbyScreen() {
  const stationsQuery = useLatestStationsQuery();
  const locationQuery = useCurrentLocationQuery();
  const nearest = useNearestStation(stationsQuery.data, locationQuery.data);
  const samplesQuery = useLast24hQuery(nearest?.station);

  const station = nearest?.station ?? null;
  const aqi = calculateAqi(station);
  const openMeteoQuery = useOpenMeteoCurrentQuery(station?.lat, station?.lon);
  const samples = useMemo(() => samplesQuery.data ?? [], [samplesQuery.data]);
  const exposure = useMemo(() => buildExposureSegments(samples), [samples]);
  const mergedCondition = useMemo(
    () => mergeAtmosphereCondition(station, openMeteoQuery.data),
    [station, openMeteoQuery.data],
  );
  const atmosphere = useAtmospherePresentation(
    mergedCondition,
    openMeteoQuery.data,
  );
  const condition = atmosphere.condition;
  const isNight = useIsNight(station?.lat ?? null, station?.lon ?? null);
  const dayCloudInkMode = condition === "haze" && !isNight;
  const stationName = getStationName(station);
  const copy = useRotatingAirCopy(condition, aqi?.category);
  const updated = station?.last_seen
    ? new Date(station.last_seen).toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "latest";
  const providerLabel = station?.provider
    ? station.provider.toUpperCase()
    : "OAQ";
  const sourceStatus = isStale(station?.last_seen) ? "stale" : "verified";
  const atmospherePreviewMode = useAtmospherePreviewStore((s) => s.mode);

  return (
    <Screen
      aqiCategory={aqi?.category ?? null}
      atmosphere={atmosphere}
      latitude={station?.lat ?? null}
      longitude={station?.lon ?? null}
      scrollable={false}
      style={styles.screen}
      tempCelsius={station?.temp ?? null}
    >
      <View style={styles.topRow}>
        <View style={styles.location}>
          <MapPin
            color={dayCloudInkMode ? DAY_CLOUD_TEXT_COLOR : OpenAqiTokens.color.ink}
            size={17}
          />
          <AppText
            variant="bodyStrong"
            style={dayCloudInkMode ? styles.dayCloudText : null}
          >
            {station?.city ?? "Barmer"}
          </AppText>
        </View>
        <Pressable style={styles.iconButton} hitSlop={12}>
          <Bell
            color={dayCloudInkMode ? DAY_CLOUD_TEXT_COLOR : OpenAqiTokens.color.ink}
            size={20}
          />
        </Pressable>
      </View>

      <View style={styles.heroCopy}>
        <AnimatedHeroCopy
          headline={copy.headline}
          inkMode={dayCloudInkMode}
          subline={copy.subline}
          highlight={copy.highlight}
        />
      </View>

      <View style={styles.aqiBlock}>
        <AqiNumber
          aqi={aqi}
          heatFromLiveTemperature={atmospherePreviewMode === "auto"}
          heatInteractive={condition === "heat"}
          rainInteractive={condition === "rain"}
          snowInteractive={condition === "snow"}
          tempCelsius={station?.temp ?? null}
        />
        <AppText variant="bodyStrong" style={styles.health}>
          {aqi?.message ?? "Waiting for verified station data."}
        </AppText>
        <AppText variant="caption">
          {aqi?.label ?? "Pollutant"} leads ·{" "}
          {station?.temp == null ? "--" : `${station.temp.toFixed(0)}°C`} · Wind{" "}
          {station?.ws == null ? "--" : `${(station.ws * 3.6).toFixed(0)} km/h`}
        </AppText>
      </View>

      <View style={styles.compactPanel}>
        <MiniExposureSummary segments={exposure} />
        <View style={styles.sourceLine}>
          <CheckCircle2
            color={
              sourceStatus === "verified"
                ? OpenAqiTokens.color.teal
                : OpenAqiTokens.color.danger
            }
            size={14}
          />
          <AppText
            variant="caption"
            numberOfLines={1}
            style={styles.sourceText}
          >
            {providerLabel} {sourceStatus} · {stationName} ·{" "}
            {nearest?.distance.toFixed(1) ?? "--"} km · {updated}
          </AppText>
        </View>
        <AppText variant="caption">
          PM2.5 {station?.pm25 == null ? "--" : station.pm25.toFixed(0)} · PM10{" "}
          {station?.pm10 == null ? "--" : station.pm10.toFixed(0)} · Humidity{" "}
          {station?.humid == null ? "--" : `${station.humid.toFixed(0)}%`}
        </AppText>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingBottom: 92,
  },
  topRow: {
    paddingTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  location: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
  },
  heroCopy: {
    marginTop: 52,
  },
  aqiBlock: {
    gap: 8,
    marginTop: "auto",
    overflow: "visible",
  },
  health: {
    color: OpenAqiTokens.color.ink,
  },
  compactPanel: {
    marginTop: 18,
    gap: 10,
  },
  sourceLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  sourceText: {
    flex: 1,
  },
  dayCloudText: {
    color: DAY_CLOUD_TEXT_COLOR,
  },
});
