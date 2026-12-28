export type NavSection =
  | 'dashboard'
  | 'chat'
  | 'forecast'
  | 'map'
  | 'alerts'
  | 'history'
  | 'settings';

export type TempUnit = 'C' | 'F';
export type AppLang = 'en' | 'ta';

export interface GeoLocation {
  name: string;
  admin1?: string;
  country: string;
  countryCode?: string;
  latitude: number;
  longitude: number;
  timezone: string;
  population?: number;
}

export interface HourlyPoint {
  time: string;
  temperature: number;
  feelsLike: number;
  humidity: number;
  precipProbability: number;
  precipitation: number;
  windSpeed: number;
  windDirection: number;
  windGusts: number;
  pressure: number;
  cloudCover: number;
  uvIndex: number;
  visibility: number;
  weatherCode: number;
  isDay: number;
}

export interface DailyPoint {
  date: string;
  weatherCode: number;
  tempMax: number;
  tempMin: number;
  apparentMax: number;
  apparentMin: number;
  sunrise: string;
  sunset: string;
  uvIndexMax: number;
  precipitationSum: number;
  precipProbabilityMax: number;
  windSpeedMax: number;
  windGustsMax: number;
  windDirectionDominant: number;
  humidityMean: number;
}

export interface WeatherPayload {
  location: GeoLocation;
  fetchedAt: string;
  source: string;
  current: {
    time: string;
    temperature: number;
    feelsLike: number;
    humidity: number;
    pressure: number;
    surfacePressure: number;
    windSpeed: number;
    windDirection: number;
    windGusts: number;
    cloudCover: number;
    precipitation: number;
    rain: number;
    weatherCode: number;
    isDay: number;
    uvIndex: number;
    visibility: number;
    precipProbability: number;
  };
  yesterday: DailyPoint | null;
  hourly: HourlyPoint[];
  daily: DailyPoint[];
}

export interface AlertItem {
  id: string;
  title: string;
  severity: 'extreme' | 'severe' | 'moderate' | 'advisory';
  category: 'rain' | 'thunderstorm' | 'wind' | 'heat' | 'cold' | 'flood' | 'cyclone' | 'official';
  source: string;
  isOfficial: boolean;
  issuedAt: string;
  expiresAt?: string;
  area: string;
  description: string;
  url?: string;
}

export interface AlertsResponse {
  alerts: AlertItem[];
  checkedSources: string[];
  checkedAt: string;
}

export interface HistoryPoint {
  date: string;
  tempMax: number;
  tempMin: number;
  tempMean: number;
  humidityMean: number;
  precipitation: number;
  windSpeedMax: number;
  pressureMean: number;
  weatherCode: number;
}

export interface MLMetrics {
  tempRegression: {
    modelName: string;
    trainSamples: number;
    testSamples: number;
    mae: number;
    rmse: number;
    r2: number;
    predictions: Array<{ date: string; actual: number; predicted: number }>;
    featureWeights: Array<{ feature: string; weight: number }>;
  };
  rainfallClassification: {
    modelName: string;
    accuracy: number;
    precision: number;
    recall: number;
    rainyDaysActual: number;
    totalTestDays: number;
    confusion: { tp: number; fp: number; tn: number; fn: number };
  };
  humidityRegression: {
    modelName: string;
    mae: number;
    rmse: number;
    r2: number;
    predictions: Array<{ date: string; actual: number; predicted: number }>;
  };
  nextDayEstimate: {
    expectedTempMean: number;
    expectedHumidity: number;
    expectedRainChance: number;
    predictedClass: string;
    caveat: string;
  };
}

export interface HistoryPayload {
  location: GeoLocation;
  source: string;
  startDate: string;
  endDate: string;
  fetchedAt: string;
  days: HistoryPoint[];
  summary: {
    avgTemp: number;
    maxTemp: number;
    minTemp: number;
    totalPrecip: number;
    rainyDays: number;
    avgHumidity: number;
    avgWind: number;
  };
  ml: MLMetrics | null;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: string;
  weatherCards?: WeatherPayload[];
  alerts?: AlertItem[];
  model?: string;
  dataSource?: string;
  error?: boolean;
}

export interface ChatThread {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

export interface RadarManifest {
  host: string;
  past: Array<{ time: number; path: string }>;
  nowcast: Array<{ time: number; path: string }>;
  fetchedAt: string;
}
