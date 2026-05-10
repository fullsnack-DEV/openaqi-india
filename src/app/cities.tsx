import { LocateFixed, Search, Star } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { useCurrentLocationQuery, useLatestStationsQuery, useOpenMeteoCurrentQuery } from '@/api/queries';
import { AppText } from '@/components/openaqi/app-text';
import { GlassSurface } from '@/components/openaqi/glass-surface';
import { MetricRow } from '@/components/openaqi/metric-row';
import { Screen } from '@/components/openaqi/screen';
import { SourceStamp } from '@/components/openaqi/source-stamp';
import { StationMapPreview } from '@/components/openaqi/station-map-preview';
import { OpenAqiTokens } from '@/constants/theme';
import { mergeAtmosphereCondition } from '@/domain/open-meteo-weather';
import { useAtmospherePresentation } from '@/hooks/use-atmosphere-presentation';
import { calculateAqi, getStationName, isStale } from '@/domain/aqi';
import { StationReading } from '@/domain/types';
import { useSavedPlaces } from '@/store/saved-places';

export default function CitiesScreen() {
  const [search, setSearch] = useState('');
  const stationsQuery = useLatestStationsQuery();
  const locationQuery = useCurrentLocationQuery();
  const openMeteoQuery = useOpenMeteoCurrentQuery(
    locationQuery.data?.lat,
    locationQuery.data?.lon,
  );
  const mergedCondition = useMemo(
    () => mergeAtmosphereCondition(null, openMeteoQuery.data),
    [openMeteoQuery.data],
  );
  const atmosphere = useAtmospherePresentation(
    mergedCondition,
    openMeteoQuery.data,
  );
  const togglePlace = useSavedPlaces((state) => state.togglePlace);
  const isSaved = useSavedPlaces((state) => state.isSaved);

  const stations = useMemo(() => {
    const query = search.trim().toLowerCase();
    const source = stationsQuery.data ?? [];
    if (!query) {
      return source.slice(0, 60);
    }
    return source
      .filter((station) =>
        `${getStationName(station)} ${station.city ?? ''} ${station.provider}`.toLowerCase().includes(query),
      )
      .slice(0, 60);
  }, [search, stationsQuery.data]);

  return (
    <Screen
      atmosphere={atmosphere}
      latitude={locationQuery.data?.lat ?? null}
      longitude={locationQuery.data?.lon ?? null}
      scrollable={false}
      style={styles.screen}
    >
      <View style={styles.header}>
        <View>
          <AppText variant="eyebrow">Cities</AppText>
          <AppText variant="headline">Find cleaner pockets</AppText>
        </View>
        <LocateFixed color={OpenAqiTokens.color.ink} size={22} />
      </View>

      <GlassSurface style={styles.search}>
        <Search color={OpenAqiTokens.color.muted} size={18} />
        <TextInput
          placeholder="Search city or station"
          placeholderTextColor={OpenAqiTokens.color.faint}
          value={search}
          onChangeText={setSearch}
          style={styles.input}
        />
      </GlassSurface>

      <GlassSurface style={styles.mapCard}>
        <StationMapPreview stations={stations} />
      </GlassSurface>

      <FlatList
        data={stations}
        keyExtractor={(item) => `${item.provider}-${item.id}`}
        showsVerticalScrollIndicator={false}
        style={styles.listFlex}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <StationRow station={item} saved={isSaved(item.id)} onSave={() => togglePlace({
            id: item.id,
            label: item.city ? `${item.city} air` : getStationName(item),
            provider: item.provider,
          })} />
        )}
      />
    </Screen>
  );
}

function StationRow({ station, saved, onSave }: { station: StationReading; saved: boolean; onSave: () => void }) {
  const aqi = calculateAqi(station);
  return (
    <GlassSurface style={styles.stationCard}>
      <View style={styles.stationTop}>
        <View style={styles.stationTitle}>
          <View style={[styles.statusDot, { backgroundColor: aqi?.color ?? OpenAqiTokens.color.faint }]} />
          <AppText variant="bodyStrong" numberOfLines={1}>
            {getStationName(station)}
          </AppText>
        </View>
        <Pressable onPress={onSave} hitSlop={12}>
          <Star
            color={saved ? OpenAqiTokens.color.amber : OpenAqiTokens.color.faint}
            fill={saved ? OpenAqiTokens.color.amber : 'transparent'}
            size={18}
          />
        </Pressable>
      </View>
      <MetricRow
        items={[
          { label: 'AQI', value: String(aqi?.value ?? '--') },
          { label: 'PM2.5', value: station.pm25 == null ? '--' : station.pm25.toFixed(0) },
          { label: 'PM10', value: station.pm10 == null ? '--' : station.pm10.toFixed(0) },
        ]}
      />
      <SourceStamp
        source={station.provider}
        station={station.city ?? 'India'}
        time={station.last_seen ? new Date(station.last_seen).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : undefined}
        stale={isStale(station.last_seen)}
      />
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingBottom: 92,
    gap: 16,
    flex: 1,
  },
  listFlex: {
    flex: 1,
  },
  header: {
    paddingTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  search: {
    height: 52,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    color: OpenAqiTokens.color.ink,
    fontSize: 16,
  },
  mapCard: {
    height: 218,
  },
  list: {
    gap: 12,
    paddingBottom: 28,
  },
  stationCard: {
    padding: 14,
    gap: 12,
  },
  stationTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  stationTitle: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
});
