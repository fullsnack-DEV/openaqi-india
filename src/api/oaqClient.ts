import { ProviderId, ProviderMeta, StationReading, StationSample } from '@/domain/types';

const CDN_BASE = 'https://oaq.notf.in';
const API_VERSION = 'v1';
const BROKER_URL = 'https://us-central1-oaqdms.cloudfunctions.net/brokerData';

type BrokerSession = {
  baseUrl: string;
  signature: string;
};

type LatestStationsResponse = {
  provider: ProviderId;
  generated_at: string;
  stations: StationReading[];
};

type Last24hResponse = {
  meta: {
    columns: string[];
  };
  data: (string | number | null)[][];
};

let activeSession: { signature: string; expires: number } | null = null;
let inFlightSession: Promise<string> | null = null;

function getExpires(signature: string) {
  const params = new URLSearchParams(signature);
  const expires = Number(params.get('Expires'));
  return Number.isFinite(expires) ? expires : 0;
}

async function getSignature() {
  const now = Math.floor(Date.now() / 1000);
  if (activeSession && activeSession.expires > now + 30 * 60) {
    return activeSession.signature;
  }

  if (!inFlightSession) {
    inFlightSession = fetch(`${BROKER_URL}?action=api_session&domain=${encodeURIComponent(CDN_BASE)}`)
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`OAQ broker failed: ${response.status}`);
        }
        return (await response.json()) as BrokerSession;
      })
      .then((session) => {
        activeSession = {
          signature: session.signature,
          expires: getExpires(session.signature),
        };
        return session.signature;
      })
      .finally(() => {
        inFlightSession = null;
      });
  }

  return inFlightSession;
}

async function signedUrl(path: string) {
  const cleanPath = path.replace(/^\//, '');
  const versionedPath = cleanPath.startsWith(API_VERSION) ? cleanPath : `${API_VERSION}/${cleanPath}`;
  const signature = await getSignature();
  return `${CDN_BASE}/${versionedPath}?${signature}`;
}

async function getJson<T>(path: string): Promise<T> {
  const url = await signedUrl(path);
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`OAQ request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

function normalizeColumn(column: string) {
  return column
    .replace('timestamp_ist', 'timestamp')
    .replace('timestamp_utc', 'timestamp')
    .replace('pm2_5', 'pm25')
    .replace('parameter_values.', '')
    .replace('_avg', '')
    .replace(/\s|\./g, '_')
    .toLowerCase();
}

export async function fetchProviders() {
  const response = await getJson<{ providers: ProviderMeta[] }>('meta/providers.json');
  return response.providers;
}

export async function fetchLatestStations(provider: ProviderId) {
  const response = await getJson<LatestStationsResponse>(
    `provider=${provider}/live/global/all_stations_latest.json`,
  );
  return response.stations.filter((station) => station.lat && station.lon);
}

export async function fetchAllLatestStations() {
  const providers: ProviderId[] = ['cpcb', 'airnet', 'aurassure'];
  const results = await Promise.allSettled(providers.map((provider) => fetchLatestStations(provider)));
  return results.flatMap((result) => (result.status === 'fulfilled' ? result.value : []));
}

export async function fetchCityStations(provider: ProviderId, city: string) {
  const response = await getJson<LatestStationsResponse>(
    `provider=${provider}/live/by_city/${city.toLowerCase()}/map_latest.json`,
  );
  return response.stations.filter((station) => station.lat && station.lon);
}

export async function fetchStationLast24h(provider: ProviderId, stationId: string) {
  const response = await getJson<Last24hResponse>(
    `provider=${provider}/live/sensors/${stationId}/last24h.json`,
  );
  return response.data.map((row) => {
    const sample: Record<string, string | number | null> = {};
    response.meta.columns.forEach((column, index) => {
      sample[normalizeColumn(column)] = row[index];
    });
    return sample as StationSample;
  });
}
