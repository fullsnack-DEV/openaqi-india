import { StyleSheet } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { OpenAqiTokens } from '@/constants/theme';
import { calculateAqi, getStationName } from '@/domain/aqi';
import { StationReading } from '@/domain/types';

type StationMapPreviewProps = {
  stations: StationReading[];
};

export function StationMapPreview({ stations }: StationMapPreviewProps) {
  const first = stations[0];

  if (!first) {
    return null;
  }

  return (
    <MapView
      style={StyleSheet.absoluteFill}
      initialRegion={{
        latitude: first.lat,
        longitude: first.lon,
        latitudeDelta: 8,
        longitudeDelta: 8,
      }}>
      {stations.slice(0, 40).map((station) => {
        const aqi = calculateAqi(station);
        return (
          <Marker
            key={`${station.provider}-${station.id}`}
            coordinate={{ latitude: station.lat, longitude: station.lon }}
            pinColor={aqi?.color ?? OpenAqiTokens.color.muted}
            title={getStationName(station)}
            description={`${aqi?.value ?? '--'} AQI · ${station.provider.toUpperCase()}`}
          />
        );
      })}
    </MapView>
  );
}
