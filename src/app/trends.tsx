import { TrendingUp } from "lucide-react-native";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";

import {
    useCurrentLocationQuery,
    useLast24hQuery,
    useLatestStationsQuery,
    useNearestStation,
    useOpenMeteoCurrentQuery,
} from "@/api/queries";
import { AppText } from "@/components/openaqi/app-text";
import { AqiTrendChart } from "@/components/openaqi/aqi-trend-chart";
import { ExposureSummary } from "@/components/openaqi/exposure-timeline";
import { GlassSurface } from "@/components/openaqi/glass-surface";
import { MetricRow } from "@/components/openaqi/metric-row";
import { Screen } from "@/components/openaqi/screen";
import { SourceStamp } from "@/components/openaqi/source-stamp";
import { OpenAqiTokens } from "@/constants/theme";
import { buildExposureSegments, calculateAqi, getStationName } from "@/domain/aqi";
import { mergeAtmosphereCondition } from "@/domain/open-meteo-weather";
import { useAtmospherePresentation } from "@/hooks/use-atmosphere-presentation";

export default function TrendsScreen() {
  const stationsQuery = useLatestStationsQuery();
  const locationQuery = useCurrentLocationQuery();
  const nearest = useNearestStation(stationsQuery.data, locationQuery.data);
  const samplesQuery = useLast24hQuery(nearest?.station);
  const openMeteoQuery = useOpenMeteoCurrentQuery(
    nearest?.station?.lat,
    nearest?.station?.lon,
  );

  const samples = useMemo(() => samplesQuery.data ?? [], [samplesQuery.data]);
  const exposure = useMemo(() => buildExposureSegments(samples), [samples]);
  const currentAqi = calculateAqi(nearest?.station);
  const values = useMemo(() => {
    const aqis = samples
      .map((sample) => calculateAqi(sample)?.value)
      .filter((value): value is number => !!value);
    return {
      average: aqis.length
        ? Math.round(aqis.reduce((sum, value) => sum + value, 0) / aqis.length)
        : currentAqi?.value,
      peak: aqis.length ? Math.max(...aqis) : currentAqi?.value,
    };
  }, [currentAqi?.value, samples]);

  const mergedCondition = useMemo(
    () => mergeAtmosphereCondition(nearest?.station, openMeteoQuery.data),
    [nearest?.station, openMeteoQuery.data],
  );
  const atmosphere = useAtmospherePresentation(
    mergedCondition,
    openMeteoQuery.data,
  );

  return (
    <Screen
      atmosphere={atmosphere}
      latitude={nearest?.station?.lat ?? null}
      longitude={nearest?.station?.lon ?? null}
      style={styles.screen}
    >
      <View style={styles.header}>
        <View>
          <AppText variant="eyebrow">Trends</AppText>
          <AppText variant="headline">The last 24 hours</AppText>
        </View>
        <TrendingUp color={OpenAqiTokens.color.ink} size={22} />
      </View>

      <GlassSurface style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <View>
            <AppText variant="bodyStrong">
              {getStationName(nearest?.station)}
            </AppText>
            <AppText variant="caption">PM2.5, PM10, and AQI pulse</AppText>
          </View>
          <AppText
            variant="headline"
            style={currentAqi && { color: currentAqi.color }}
          >
            {currentAqi?.value ?? "--"}
          </AppText>
        </View>
        <AqiTrendChart samples={samples} />
      </GlassSurface>

      <MetricRow
        items={[
          { label: "Avg AQI", value: String(values.average ?? "--") },
          { label: "Peak AQI", value: String(values.peak ?? "--") },
          { label: "Dominant", value: currentAqi?.label ?? "--" },
        ]}
      />

      <GlassSurface style={styles.exposureCard}>
        <ExposureSummary segments={exposure} />
      </GlassSurface>

      <SourceStamp
        source={nearest?.station.provider ?? "OAQ"}
        station={getStationName(nearest?.station)}
        time="live feed"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingBottom: 92,
    gap: 16,
  },
  header: {
    paddingTop: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  chartCard: {
    padding: 16,
    gap: 12,
  },
  chartHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 12,
  },
  exposureCard: {
    padding: 16,
  },
});
