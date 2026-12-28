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

export function describeWmoCode(code: number): string {
  const map: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Depositing rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    56: 'Light freezing drizzle',
    57: 'Dense freezing drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Light freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snowfall',
    73: 'Moderate snowfall',
    75: 'Heavy snowfall',
    77: 'Snow grains',
    80: 'Slight rain showers',
    81: 'Moderate rain showers',
    82: 'Violent rain showers',
    85: 'Slight snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Thunderstorm with slight hail',
    99: 'Thunderstorm with heavy hail',
  };
  return map[code] ?? 'Variable conditions';
}

export async function geocodeLocation(query: string): Promise<GeoLocation[]> {
  const clean = query.trim();
  if (!clean) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(clean)}&count=8&language=en&format=json`;
  const res = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!res.ok) {
    throw new Error(`Geocoding service responded with HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    results?: Array<{
      name: string;
      admin1?: string;
      country?: string;
      country_code?: string;
      latitude: number;
      longitude: number;
      timezone?: string;
      population?: number;
    }>;
  };
  return (data.results ?? []).map((r) => ({
    name: r.name,
    admin1: r.admin1,
    country: r.country ?? r.country_code ?? 'Unknown',
    countryCode: r.country_code,
    latitude: r.latitude,
    longitude: r.longitude,
    timezone: r.timezone ?? 'auto',
    population: r.population,
  }));
}

export async function reverseGeocode(lat: number, lon: number): Promise<GeoLocation> {
  try {
    const url = `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (res.ok) {
      const data = (await res.json()) as {
        city?: string;
        locality?: string;
        principalSubdivision?: string;
        countryName?: string;
        countryCode?: string;
      };
      const name = data.city || data.locality || data.principalSubdivision || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
      return {
        name,
        admin1: data.principalSubdivision,
        country: data.countryName || data.countryCode || 'Unknown',
        countryCode: data.countryCode,
        latitude: lat,
        longitude: lon,
        timezone: 'auto',
      };
    }
  } catch {
    // Fall through to coordinate label
  }
  return {
    name: `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
    country: 'Coordinates',
    latitude: lat,
    longitude: lon,
    timezone: 'auto',
  };
}

export async function fetchWeather(
  lat: number,
  lon: number,
  meta?: Partial<GeoLocation>
): Promise<WeatherPayload> {
  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    current:
      'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,pressure_msl,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly:
      'temperature_2m,relative_humidity_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,pressure_msl,cloud_cover,visibility,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day',
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,relative_humidity_2m_mean',
    past_days: '1',
    forecast_days: '14',
    timezone: meta?.timezone && meta.timezone !== 'auto' ? meta.timezone : 'auto',
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) {
    throw new Error(`Open-Meteo forecast API responded with HTTP ${res.status}`);
  }
  const data = (await res.json()) as any;

  const dailyAll: DailyPoint[] = (data.daily?.time ?? []).map((date: string, i: number) => ({
    date,
    weatherCode: data.daily.weather_code?.[i] ?? 0,
    tempMax: data.daily.temperature_2m_max?.[i] ?? 0,
    tempMin: data.daily.temperature_2m_min?.[i] ?? 0,
    apparentMax: data.daily.apparent_temperature_max?.[i] ?? 0,
    apparentMin: data.daily.apparent_temperature_min?.[i] ?? 0,
    sunrise: data.daily.sunrise?.[i] ?? '',
    sunset: data.daily.sunset?.[i] ?? '',
    uvIndexMax: data.daily.uv_index_max?.[i] ?? 0,
    precipitationSum: data.daily.precipitation_sum?.[i] ?? 0,
    precipProbabilityMax: data.daily.precipitation_probability_max?.[i] ?? 0,
    windSpeedMax: data.daily.wind_speed_10m_max?.[i] ?? 0,
    windGustsMax: data.daily.wind_gusts_10m_max?.[i] ?? 0,
    windDirectionDominant: data.daily.wind_direction_10m_dominant?.[i] ?? 0,
    humidityMean: data.daily.relative_humidity_2m_mean?.[i] ?? 0,
  }));

  // Because past_days=1, index 0 is yesterday and index 1 is today
  const yesterday = dailyAll.length > 1 ? dailyAll[0] : null;
  const daily = dailyAll.length > 1 ? dailyAll.slice(1) : dailyAll;

  const currentHourKey: string = (data.current?.time ?? '').slice(0, 13);
  const hourlyTimes: string[] = data.hourly?.time ?? [];
  let startIdx = hourlyTimes.findIndex((t) => t.slice(0, 13) >= currentHourKey);
  if (startIdx < 0) startIdx = 0;

  const mapHour = (i: number): HourlyPoint => ({
    time: hourlyTimes[i],
    temperature: data.hourly.temperature_2m?.[i] ?? 0,
    feelsLike: data.hourly.apparent_temperature?.[i] ?? 0,
    humidity: data.hourly.relative_humidity_2m?.[i] ?? 0,
    precipProbability: data.hourly.precipitation_probability?.[i] ?? 0,
    precipitation: data.hourly.precipitation?.[i] ?? 0,
    windSpeed: data.hourly.wind_speed_10m?.[i] ?? 0,
    windDirection: data.hourly.wind_direction_10m?.[i] ?? 0,
    windGusts: data.hourly.wind_gusts_10m?.[i] ?? 0,
    pressure: data.hourly.pressure_msl?.[i] ?? 1013,
    cloudCover: data.hourly.cloud_cover?.[i] ?? 0,
    uvIndex: data.hourly.uv_index?.[i] ?? 0,
    visibility: data.hourly.visibility?.[i] ?? 10000,
    weatherCode: data.hourly.weather_code?.[i] ?? 0,
    isDay: data.hourly.is_day?.[i] ?? 1,
  });

  const hourly: HourlyPoint[] = [];
  for (let i = startIdx; i < Math.min(startIdx + 48, hourlyTimes.length); i++) {
    hourly.push(mapHour(i));
  }

  const currentHour = hourly[0];
  const resolvedTz = data.timezone || meta?.timezone || 'UTC';

  return {
    location: {
      name: meta?.name || `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
      admin1: meta?.admin1,
      country: meta?.country || 'Unknown',
      countryCode: meta?.countryCode,
      latitude: data.latitude ?? lat,
      longitude: data.longitude ?? lon,
      timezone: resolvedTz,
      population: meta?.population,
    },
    fetchedAt: new Date().toISOString(),
    source: 'Open-Meteo Live Weather API',
    current: {
      time: data.current?.time ?? new Date().toISOString(),
      temperature: data.current?.temperature_2m ?? 0,
      feelsLike: data.current?.apparent_temperature ?? 0,
      humidity: data.current?.relative_humidity_2m ?? 0,
      pressure: data.current?.pressure_msl ?? 1013,
      surfacePressure: data.current?.surface_pressure ?? 1013,
      windSpeed: data.current?.wind_speed_10m ?? 0,
      windDirection: data.current?.wind_direction_10m ?? 0,
      windGusts: data.current?.wind_gusts_10m ?? 0,
      cloudCover: data.current?.cloud_cover ?? 0,
      precipitation: data.current?.precipitation ?? 0,
      rain: data.current?.rain ?? 0,
      weatherCode: data.current?.weather_code ?? 0,
      isDay: data.current?.is_day ?? 1,
      uvIndex: currentHour?.uvIndex ?? 0,
      visibility: currentHour?.visibility ?? 10000,
      precipProbability: currentHour?.precipProbability ?? 0,
    },
    yesterday,
    hourly,
    daily,
  };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export async function fetchAlerts(
  lat: number,
  lon: number,
  weather?: WeatherPayload
): Promise<{ alerts: AlertItem[]; checkedSources: string[]; checkedAt: string }> {
  const alerts: AlertItem[] = [];
  const checkedSources: string[] = [];
  const checkedAt = new Date().toISOString();

  // 1. Official NOAA / NWS Alerts (active inside US/territories)
  try {
    const nwsRes = await fetch(
      `https://api.weather.gov/alerts/active?point=${lat.toFixed(4)},${lon.toFixed(4)}`,
      {
        headers: { 'User-Agent': 'SkycastAI/1.0 (weather-dashboard)' },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (nwsRes.ok) {
      checkedSources.push('NOAA / National Weather Service (US)');
      const nwsData = (await nwsRes.json()) as { features?: Array<any> };
      for (const f of (nwsData.features ?? []).slice(0, 6)) {
        const p = f.properties ?? {};
        const sevRaw = String(p.severity ?? '').toLowerCase();
        const severity: AlertItem['severity'] =
          sevRaw === 'extreme'
            ? 'extreme'
            : sevRaw === 'severe'
            ? 'severe'
            : sevRaw === 'moderate'
            ? 'moderate'
            : 'advisory';
        alerts.push({
          id: `nws-${f.id || Math.random()}`,
          title: p.event || p.headline || 'Weather Advisory',
          severity,
          category: 'official',
          source: p.senderName || 'NOAA / National Weather Service',
          isOfficial: true,
          issuedAt: p.sent || p.effective || checkedAt,
          expiresAt: p.expires,
          area: p.areaDesc || 'Selected area',
          description: String(p.headline || p.description || '').slice(0, 420),
          url: p['@id'],
        });
      }
    }
  } catch {
    // Location outside US or NWS temporarily unavailable
  }

  // 2. Global GDACS Tropical Cyclone / Flood / Severe Event Alerts within 1,500 km
  try {
    const gdacsRes = await fetch(
      'https://www.gdacs.org/gdacsapi/api/events/geteventlist/MAP',
      { signal: AbortSignal.timeout(7000) }
    );
    if (gdacsRes.ok) {
      checkedSources.push('GDACS Global Disaster Alerts');
      const gdacsData = (await gdacsRes.json()) as { features?: Array<any> };
      const relevant = (gdacsData.features ?? []).filter((f) => {
        const type = String(f?.properties?.eventtype ?? '').toUpperCase();
        if (!['TC', 'FL', 'DR', 'VO'].includes(type)) return false;
        const coords = f?.geometry?.coordinates;
        if (!Array.isArray(coords) || coords.length < 2) return false;
        const dist = haversineKm(lat, lon, Number(coords[1]), Number(coords[0]));
        return dist <= 1500;
      });
      for (const f of relevant.slice(0, 5)) {
        const p = f.properties ?? {};
        const coords = f.geometry.coordinates;
        const dist = Math.round(haversineKm(lat, lon, Number(coords[1]), Number(coords[0])));
        const alertLvl = String(p.alertlevel ?? '').toLowerCase();
        const type = String(p.eventtype ?? '').toUpperCase();
        alerts.push({
          id: `gdacs-${p.eventid || Math.random()}`,
          title: p.name || (type === 'TC' ? 'Tropical Cyclone Event' : 'Flood Alert'),
          severity: alertLvl === 'red' ? 'extreme' : alertLvl === 'orange' ? 'severe' : 'moderate',
          category: type === 'TC' ? 'cyclone' : type === 'FL' ? 'flood' : 'official',
          source: 'GDACS (Global Disaster Alert and Coordination System)',
          isOfficial: true,
          issuedAt: p.fromdate || checkedAt,
          expiresAt: p.todate,
          area: `${p.country || 'Regional'} (~${dist} km away)`,
          description: String(p.description || `${p.eventname || 'Active hazard'} tracked by GDACS. Verify with local meteorological authorities.`).slice(0, 380),
          url: p.url?.report,
        });
      }
    }
  } catch {
    // GDACS unreachable
  }

  // 3. Automated Meteorological Threshold Advisories (from real Open-Meteo data)
  if (weather) {
    checkedSources.push('Open-Meteo Automated Forecast Thresholds');
    const next72h = weather.daily.slice(0, 3);
    for (const day of next72h) {
      if ([95, 96, 99].includes(day.weatherCode)) {
        alerts.push({
          id: `auto-ts-${day.date}`,
          title: day.weatherCode >= 96 ? 'Thunderstorm & Hail Risk' : 'Thunderstorm Risk',
          severity: day.weatherCode >= 96 ? 'severe' : 'moderate',
          category: 'thunderstorm',
          source: 'Automated Threshold Check (Open-Meteo)',
          isOfficial: false,
          issuedAt: weather.fetchedAt,
          area: weather.location.name,
          description: `Forecast weather code indicates convective thunderstorm activity on ${day.date} with up to ${day.precipitationSum.toFixed(1)} mm precipitation and ${Math.round(day.windGustsMax)} km/h gusts. Not an official warning.`,
        });
      }
      if (day.precipitationSum >= 25) {
        alerts.push({
          id: `auto-rain-${day.date}`,
          title: day.precipitationSum >= 60 ? 'Heavy Rainfall Advisory' : 'Notable Rainfall Advisory',
          severity: day.precipitationSum >= 60 ? 'severe' : 'advisory',
          category: 'rain',
          source: 'Automated Threshold Check (Open-Meteo)',
          isOfficial: false,
          issuedAt: weather.fetchedAt,
          area: weather.location.name,
          description: `Forecast projects ${day.precipitationSum.toFixed(1)} mm total rainfall on ${day.date} (${day.precipProbabilityMax}% max probability). Monitor local drainage and official bulletins.`,
        });
      }
      if (day.windGustsMax >= 60) {
        alerts.push({
          id: `auto-wind-${day.date}`,
          title: day.windGustsMax >= 85 ? 'High Wind Gust Advisory' : 'Strong Gusts Advisory',
          severity: day.windGustsMax >= 85 ? 'severe' : 'moderate',
          category: 'wind',
          source: 'Automated Threshold Check (Open-Meteo)',
          isOfficial: false,
          issuedAt: weather.fetchedAt,
          area: weather.location.name,
          description: `Peak wind gusts forecast near ${Math.round(day.windGustsMax)} km/h (sustained ${Math.round(day.windSpeedMax)} km/h) on ${day.date}. Secure loose outdoor items.`,
        });
      }
      if (day.tempMax >= 39) {
        alerts.push({
          id: `auto-heat-${day.date}`,
          title: 'Heatwave Threshold Advisory',
          severity: day.tempMax >= 43 ? 'severe' : 'moderate',
          category: 'heat',
          source: 'Automated Threshold Check (Open-Meteo)',
          isOfficial: false,
          issuedAt: weather.fetchedAt,
          area: weather.location.name,
          description: `Peak temperature forecast at ${day.tempMax.toFixed(1)}°C (feels like ${day.apparentMax.toFixed(1)}°C) on ${day.date}. Limit midday outdoor exertion and stay hydrated.`,
        });
      }
      if (day.tempMin <= 2) {
        alerts.push({
          id: `auto-cold-${day.date}`,
          title: 'Cold Wave / Frost Advisory',
          severity: day.tempMin <= -5 ? 'severe' : 'advisory',
          category: 'cold',
          source: 'Automated Threshold Check (Open-Meteo)',
          isOfficial: false,
          issuedAt: weather.fetchedAt,
          area: weather.location.name,
          description: `Overnight low forecast at ${day.tempMin.toFixed(1)}°C on ${day.date}. Take precautions for exposed pipes, crops, and sensitive travel.`,
        });
      }
    }
  }

  return { alerts, checkedSources, checkedAt };
}

// Simple Gaussian elimination solver for Ridge Regression (small d <= 10)
function solveRidgeRegression(
  X: number[][],
  y: number[],
  lambda = 1.0
): { weights: number[]; bias: number } {
  const n = X.length;
  const d = X[0].length;
  // Standardize features? Keep simple: add bias term as unpenalized column 0
  const m = d + 1;
  const A: number[][] = Array.from({ length: m }, () => Array(m).fill(0));
  const b: number[] = Array(m).fill(0);

  for (let i = 0; i < n; i++) {
    const row = [1, ...X[i]];
    for (let r = 0; r < m; r++) {
      b[r] += row[r] * y[i];
      for (let c = 0; c < m; c++) {
        A[r][c] += row[r] * row[c];
      }
    }
  }
  for (let r = 1; r < m; r++) {
    A[r][r] += lambda;
  }

  // Augmented matrix Gaussian elimination with partial pivoting
  const aug = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < m; col++) {
    let pivot = col;
    for (let row = col + 1; row < m; row++) {
      if (Math.abs(aug[row][col]) > Math.abs(aug[pivot][col])) pivot = row;
    }
    [aug[col], aug[pivot]] = [aug[pivot], aug[col]];
    const diag = aug[col][col] || 1e-8;
    for (let c = col; c <= m; c++) aug[col][c] /= diag;
    for (let row = 0; row < m; row++) {
      if (row === col) continue;
      const factor = aug[row][col];
      for (let c = col; c <= m; c++) aug[row][c] -= factor * aug[col][c];
    }
  }

  const sol = aug.map((row) => row[m]);
  return { bias: sol[0], weights: sol.slice(1) };
}

function predictLinear(x: number[], model: { weights: number[]; bias: number }): number {
  return x.reduce((sum, val, i) => sum + val * model.weights[i], model.bias);
}

function evalRegression(actuals: number[], preds: number[]) {
  const n = actuals.length || 1;
  let absSum = 0;
  let sqSum = 0;
  const mean = actuals.reduce((a, b) => a + b, 0) / n;
  let totSum = 0;
  for (let i = 0; i < actuals.length; i++) {
    const err = actuals[i] - preds[i];
    absSum += Math.abs(err);
    sqSum += err * err;
    totSum += (actuals[i] - mean) ** 2;
  }
  const mae = absSum / n;
  const rmse = Math.sqrt(sqSum / n);
  const r2 = totSum > 1e-6 ? 1 - sqSum / totSum : 0;
  return {
    mae: Number(mae.toFixed(2)),
    rmse: Number(rmse.toFixed(2)),
    r2: Number(r2.toFixed(3)),
  };
}

function computeHistoricalML(days: HistoryPoint[]): MLMetrics | null {
  if (days.length < 28) return null;

  const featureNames = [
    'Temp Lag-1',
    'Temp Lag-2',
    'Humidity Lag-1',
    'Wind Lag-1',
    'Precip Lag-1',
    'Season Sin',
    'Season Cos',
  ];

  const samples: Array<{
    date: string;
    x: number[];
    yTemp: number;
    yHum: number;
    yRain: number;
  }> = [];

  for (let i = 2; i < days.length; i++) {
    const d0 = days[i];
    const d1 = days[i - 1];
    const d2 = days[i - 2];
    const dt = new Date(d0.date + 'T00:00:00Z');
    const doy = Math.floor(
      (dt.getTime() - new Date(dt.getUTCFullYear(), 0, 0).getTime()) / 86400000
    );
    const angle = (2 * Math.PI * doy) / 365.25;
    samples.push({
      date: d0.date,
      x: [
        d1.tempMean,
        d2.tempMean,
        d1.humidityMean,
        d1.windSpeedMax,
        d1.precipitation,
        Math.sin(angle),
        Math.cos(angle),
      ],
      yTemp: d0.tempMean,
      yHum: d0.humidityMean,
      yRain: d0.precipitation >= 1.0 ? 1 : 0,
    });
  }

  const splitIdx = Math.floor(samples.length * 0.75);
  const train = samples.slice(0, splitIdx);
  const test = samples.slice(splitIdx);

  // Standardize features on train only
  const dCount = featureNames.length;
  const means = Array(dCount).fill(0);
  const stds = Array(dCount).fill(1);
  for (let j = 0; j < dCount; j++) {
    means[j] = train.reduce((s, r) => s + r.x[j], 0) / train.length;
    const variance = train.reduce((s, r) => s + (r.x[j] - means[j]) ** 2, 0) / train.length;
    stds[j] = Math.sqrt(variance) || 1;
  }
  const scale = (x: number[]) => x.map((v, j) => (v - means[j]) / stds[j]);

  const XTrain = train.map((r) => scale(r.x));
  const XTest = test.map((r) => scale(r.x));

  const tempModel = solveRidgeRegression(
    XTrain,
    train.map((r) => r.yTemp),
    2.0
  );
  const tempPreds = XTest.map((x) => Number(predictLinear(x, tempModel).toFixed(2)));
  const tempEval = evalRegression(
    test.map((r) => r.yTemp),
    tempPreds
  );

  const humModel = solveRidgeRegression(
    XTrain,
    train.map((r) => r.yHum),
    3.0
  );
  const humPreds = XTest.map((x) =>
    Number(Math.min(100, Math.max(0, predictLinear(x, humModel))).toFixed(1))
  );
  const humEval = evalRegression(
    test.map((r) => r.yHum),
    humPreds
  );

  // Rainfall linear probability baseline (ridge on binary 0/1 clipped to [0,1])
  const rainModel = solveRidgeRegression(
    XTrain,
    train.map((r) => r.yRain),
    6.0
  );
  let tp = 0,
    fp = 0,
    tn = 0,
    fn = 0;
  for (let i = 0; i < test.length; i++) {
    const score = predictLinear(XTest[i], rainModel);
    const pred = score >= 0.42 ? 1 : 0;
    const actual = test[i].yRain;
    if (pred === 1 && actual === 1) tp++;
    else if (pred === 1 && actual === 0) fp++;
    else if (pred === 0 && actual === 0) tn++;
    else fn++;
  }
  const totalTest = test.length || 1;
  const accuracy = Number((((tp + tn) / totalTest) * 100).toFixed(1));
  const precision = tp + fp > 0 ? Number(((tp / (tp + fp)) * 100).toFixed(1)) : 0;
  const recall = tp + fn > 0 ? Number(((tp / (tp + fn)) * 100).toFixed(1)) : 0;

  // Next-day exploratory projection from latest two historical days
  const last1 = days[days.length - 1];
  const last2 = days[days.length - 2];
  const nextDt = new Date(new Date(last1.date + 'T00:00:00Z').getTime() + 86400000);
  const doy = Math.floor(
    (nextDt.getTime() - new Date(nextDt.getUTCFullYear(), 0, 0).getTime()) / 86400000
  );
  const angle = (2 * Math.PI * doy) / 365.25;
  const nextRaw = [
    last1.tempMean,
    last2.tempMean,
    last1.humidityMean,
    last1.windSpeedMax,
    last1.precipitation,
    Math.sin(angle),
    Math.cos(angle),
  ];
  const nextScaled = scale(nextRaw);
  const expectedTempMean = Number(predictLinear(nextScaled, tempModel).toFixed(1));
  const expectedHumidity = Number(
    Math.min(100, Math.max(0, predictLinear(nextScaled, humModel))).toFixed(0)
  );
  const expectedRainChance = Number(
    Math.min(99, Math.max(1, predictLinear(nextScaled, rainModel) * 100)).toFixed(0)
  );

  const predictedClass =
    expectedRainChance >= 60
      ? 'Rain Likely'
      : expectedHumidity >= 75
      ? 'Humid / Cloudy'
      : 'Dry / Fair';

  return {
    tempRegression: {
      modelName: 'Ridge Regression (Lag-2 + Seasonal)',
      trainSamples: train.length,
      testSamples: test.length,
      ...tempEval,
      predictions: test.map((r, i) => ({
        date: r.date,
        actual: Number(r.yTemp.toFixed(1)),
        predicted: tempPreds[i],
      })),
      featureWeights: featureNames
        .map((feature, i) => ({
          feature,
          weight: Number(tempModel.weights[i].toFixed(3)),
        }))
        .sort((a, b) => Math.abs(b.weight) - Math.abs(a.weight)),
    },
    rainfallClassification: {
      modelName: 'Regularized Linear Rain Baseline (>= 1 mm/day)',
      accuracy,
      precision,
      recall,
      rainyDaysActual: tp + fn,
      totalTestDays: test.length,
      confusion: { tp, fp, tn, fn },
    },
    humidityRegression: {
      modelName: 'Ridge Regression (Humidity %)',
      ...humEval,
      predictions: test.map((r, i) => ({
        date: r.date,
        actual: Number(r.yHum.toFixed(1)),
        predicted: humPreds[i],
      })),
    },
    nextDayEstimate: {
      expectedTempMean,
      expectedHumidity,
      expectedRainChance,
      predictedClass,
      caveat:
        'Statistical lag baseline trained on historical Open-Meteo archive data only. Use NWP forecast models and official meteorological agencies for operational decisions or severe weather/cyclone risk.',
    },
  };
}

export async function fetchHistory(
  lat: number,
  lon: number,
  daysCount = 90,
  meta?: Partial<GeoLocation>
): Promise<HistoryPayload> {
  const clampedDays = Math.min(365, Math.max(30, daysCount));
  // Open-Meteo archive has ~5-day lag
  const endObj = new Date(Date.now() - 5 * 86400000);
  const startObj = new Date(endObj.getTime() - clampedDays * 86400000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10);
  const startDate = fmt(startObj);
  const endDate = fmt(endObj);

  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lon.toFixed(4),
    start_date: startDate,
    end_date: endDate,
    daily:
      'weather_code,temperature_2m_max,temperature_2m_min,temperature_2m_mean,relative_humidity_2m_mean,precipitation_sum,wind_speed_10m_max,pressure_msl_mean',
    timezone: 'auto',
  });

  const url = `https://archive-api.open-meteo.com/v1/archive?${params.toString()}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    throw new Error(`Open-Meteo Archive API responded with HTTP ${res.status}`);
  }
  const data = (await res.json()) as any;
  const times: string[] = data.daily?.time ?? [];
  const days: HistoryPoint[] = [];
  for (let i = 0; i < times.length; i++) {
    const tMean = data.daily.temperature_2m_mean?.[i];
    if (tMean == null) continue;
    days.push({
      date: times[i],
      tempMax: Number((data.daily.temperature_2m_max?.[i] ?? tMean).toFixed(1)),
      tempMin: Number((data.daily.temperature_2m_min?.[i] ?? tMean).toFixed(1)),
      tempMean: Number(tMean.toFixed(1)),
      humidityMean: Number((data.daily.relative_humidity_2m_mean?.[i] ?? 0).toFixed(1)),
      precipitation: Number((data.daily.precipitation_sum?.[i] ?? 0).toFixed(1)),
      windSpeedMax: Number((data.daily.wind_speed_10m_max?.[i] ?? 0).toFixed(1)),
      pressureMean: Number((data.daily.pressure_msl_mean?.[i] ?? 1013).toFixed(1)),
      weatherCode: data.daily.weather_code?.[i] ?? 0,
    });
  }

  const n = days.length || 1;
  const summary = {
    avgTemp: Number((days.reduce((s, d) => s + d.tempMean, 0) / n).toFixed(1)),
    maxTemp: days.length ? Math.max(...days.map((d) => d.tempMax)) : 0,
    minTemp: days.length ? Math.min(...days.map((d) => d.tempMin)) : 0,
    totalPrecip: Number(days.reduce((s, d) => s + d.precipitation, 0).toFixed(1)),
    rainyDays: days.filter((d) => d.precipitation >= 1.0).length,
    avgHumidity: Number((days.reduce((s, d) => s + d.humidityMean, 0) / n).toFixed(1)),
    avgWind: Number((days.reduce((s, d) => s + d.windSpeedMax, 0) / n).toFixed(1)),
  };

  return {
    location: {
      name: meta?.name || `${lat.toFixed(2)}°, ${lon.toFixed(2)}°`,
      admin1: meta?.admin1,
      country: meta?.country || 'Unknown',
      countryCode: meta?.countryCode,
      latitude: data.latitude ?? lat,
      longitude: data.longitude ?? lon,
      timezone: data.timezone || 'UTC',
    },
    source: 'Open-Meteo Historical Archive (ERA5 Reanalysis)',
    startDate,
    endDate,
    fetchedAt: new Date().toISOString(),
    days,
    summary,
    ml: computeHistoricalML(days),
  };
}

export async function fetchRainViewerRadar() {
  const res = await fetch('https://api.rainviewer.com/public/weather-maps.json', {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error(`RainViewer API responded with HTTP ${res.status}`);
  }
  const data = (await res.json()) as {
    host?: string;
    radar?: {
      past?: Array<{ time: number; path: string }>;
      nowcast?: Array<{ time: number; path: string }>;
    };
  };
  return {
    host: data.host ?? 'https://tilecache.rainviewer.com',
    past: data.radar?.past ?? [],
    nowcast: data.radar?.nowcast ?? [],
    fetchedAt: new Date().toISOString(),
  };
}
