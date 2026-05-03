import * as Location from 'expo-location';
import { useMemo } from 'react';

import { fetchOpenMeteoCurrent } from './openMeteoClient';
import {
  fetchAllLatestStations,
  fetchCityStations,
  fetchProviders,
  fetchStationLast24h,
} from './oaqClient';

import { distanceKm } from '@/domain/aqi';
import { FALLBACK_LAST_24H, FALLBACK_STATIONS } from '@/domain/mock-data';
import { ProviderId, StationReading } from '@/domain/types';
import { useQuery } from '@tanstack/react-query';

export const queryKeys = {
  providers: ['providers'] as const,
  stations: ['stations', 'latest'] as const,
  cityStations: (provider: ProviderId, city: string) => ['stations', provider, city] as const,
  location: ['location'] as const,
  last24h: (provider: ProviderId, stationId: string) => ['last24h', provider, stationId] as const,
  openMeteoCurrent: (lat: number, lon: number) =>
    ['openMeteo', 'current', lat, lon] as const,
};

export function useProvidersQuery() {
  return useQuery({
    queryKey: queryKeys.providers,
    queryFn: fetchProviders,
    staleTime: 24 * 60 * 60 * 1000,
  });
}

export function useLatestStationsQuery() {
  return useQuery({
    queryKey: queryKeys.stations,
    queryFn: fetchAllLatestStations,
    staleTime: 5 * 60 * 1000,
    retry: 1,
    placeholderData: FALLBACK_STATIONS,
  });
}

export function useCityStationsQuery(provider: ProviderId, city: string) {
  return useQuery({
    queryKey: queryKeys.cityStations(provider, city),
    queryFn: () => fetchCityStations(provider, city),
    enabled: city.trim().length > 2,
    staleTime: 5 * 60 * 1000,
  });
}

export function useCurrentLocationQuery() {
  return useQuery({
    queryKey: queryKeys.location,
    queryFn: async () => {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== 'granted') {
        return null;
      }
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      return {
        lat: location.coords.latitude,
        lon: location.coords.longitude,
      };
    },
    staleTime: 10 * 60 * 1000,
    retry: false,
  });
}

export function useNearestStation(stations?: StationReading[], position?: { lat: number; lon: number } | null) {
  return useMemo(() => {
    const source = stations && stations.length > 0 ? stations : FALLBACK_STATIONS;
    const origin = position ?? { lat: FALLBACK_STATIONS[0].lat, lon: FALLBACK_STATIONS[0].lon };

    return source.reduce<{ station: StationReading; distance: number } | null>((nearest, station) => {
      const distance = distanceKm(origin, station);
      if (!nearest || distance < nearest.distance) {
        return { station, distance };
      }
      return nearest;
    }, null);
  }, [position, stations]);
}

export function useOpenMeteoCurrentQuery(
  lat?: number | null,
  lon?: number | null,
) {
  const enabled =
    lat != null &&
    lon != null &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180;

  return useQuery({
    queryKey:
      enabled ? queryKeys.openMeteoCurrent(lat!, lon!) : ['openMeteo', 'none'],
    queryFn: () => fetchOpenMeteoCurrent(lat!, lon!),
    enabled,
    staleTime: 10 * 60 * 1000,
    retry: 1,
  });
}

export function useLast24hQuery(station?: StationReading | null) {
  return useQuery({
    queryKey: station ? queryKeys.last24h(station.provider, station.id) : ['last24h', 'none'],
    queryFn: () => {
      if (!station) {
        return FALLBACK_LAST_24H;
      }
      return fetchStationLast24h(station.provider, station.id);
    },
    enabled: !!station,
    staleTime: 5 * 60 * 1000,
    retry: 1,
    placeholderData: FALLBACK_LAST_24H,
  });
}
