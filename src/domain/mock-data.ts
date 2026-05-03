import { StationReading, StationSample } from './types';

export const FALLBACK_STATION: StationReading = {
  id: '103',
  name: 'Railway Colony, Barmer - RSPCB',
  city: 'Barmer',
  lat: 25.7532,
  lon: 71.3926,
  provider: 'cpcb',
  type: 'Reference Station',
  last_seen: new Date().toISOString(),
  pm25: 63,
  pm10: 154,
  no2: 21,
  so2: 8,
  co: 0.9,
  o3: 48,
  temp: 34,
  humid: 38,
  ws: 3.1,
};

export const FALLBACK_STATIONS: StationReading[] = [
  FALLBACK_STATION,
  {
    ...FALLBACK_STATION,
    id: 'delhi-demo',
    name: 'CRRI Mathura Road, Delhi - IMD',
    city: 'New Delhi',
    lat: 28.5512,
    lon: 77.2736,
    pm25: 54,
    pm10: 126,
    temp: 31,
    ws: 4.2,
  },
  {
    ...FALLBACK_STATION,
    id: 'bengaluru-demo',
    name: 'Atria University',
    city: 'Bengaluru',
    lat: 13.0328,
    lon: 77.5919,
    provider: 'aurassure',
    pm25: 28,
    pm10: 58,
    temp: 29,
    ws: 2.2,
  },
];

export const FALLBACK_LAST_24H: StationSample[] = Array.from({ length: 32 }, (_, index) => {
  const timestamp = new Date(Date.now() - (31 - index) * 45 * 60 * 1000).toISOString();
  const wave = Math.sin(index / 4) * 16;
  return {
    timestamp,
    pm25: Math.max(18, 58 + wave + (index > 18 ? 8 : 0)),
    pm10: Math.max(40, 126 + wave * 1.4),
    temp: 34,
    humid: 38,
  };
});
