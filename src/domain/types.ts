export type ProviderId = 'cpcb' | 'airnet' | 'aurassure';

export type PollutantKey =
  | 'pm25'
  | 'pm10'
  | 'no2'
  | 'so2'
  | 'co'
  | 'o3'
  | 'nh3'
  | 'nox';

export type WeatherCondition = 'clear' | 'rain' | 'snow' | 'heat' | 'wind' | 'haze';

export type AqiCategory =
  | 'Good'
  | 'Satisfactory'
  | 'Moderate'
  | 'Poor'
  | 'Very Poor'
  | 'Severe';

export type AqiBreakPoint = {
  concentrationLow: number;
  concentrationHigh: number;
  indexLow: number;
  indexHigh: number;
  category: AqiCategory;
};

export type AqiResult = {
  value: number;
  category: AqiCategory;
  color: string;
  pollutant: PollutantKey;
  label: string;
  message: string;
};

export type ProviderMeta = {
  id: ProviderId;
  name: string;
  attribution: string;
};

export type StationReading = {
  id: string;
  name?: string;
  station_name?: string;
  location_name?: string;
  city?: string;
  lat: number;
  lon: number;
  provider: ProviderId;
  type?: string;
  last_seen?: string;
  pm25?: number | null;
  pm10?: number | null;
  no2?: number | null;
  so2?: number | null;
  co?: number | null;
  o3?: number | null;
  temp?: number | null;
  humid?: number | null;
  ws?: number | null;
  wd?: number | null;
  nh3?: number | null;
  nox?: number | null;
};

export type StationSample = {
  timestamp: string;
  pm25?: number | null;
  pm10?: number | null;
  no2?: number | null;
  so2?: number | null;
  co?: number | null;
  o3?: number | null;
  nh3?: number | null;
  nox?: number | null;
  temp?: number | null;
  humid?: number | null;
};

export type ExposureSegment = {
  label: 'Clean' | 'Caution' | 'Poor';
  minutes: number;
  color: string;
};

export type SavedPlace = {
  id: string;
  label: string;
  provider: ProviderId;
};
