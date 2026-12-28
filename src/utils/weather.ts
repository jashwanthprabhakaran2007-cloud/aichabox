import type { AppLang, TempUnit, WeatherPayload } from '../types';

export function convertTemp(tempC: number, unit: TempUnit): number {
  return unit === 'F' ? tempC * 1.8 + 32 : tempC;
}

export function formatTemp(tempC: number, unit: TempUnit, decimals = 0): string {
  const val = convertTemp(tempC, unit);
  return `${val.toFixed(decimals)}°${unit}`;
}

export function formatTempValue(tempC: number, unit: TempUnit, decimals = 0): string {
  return `${convertTemp(tempC, unit).toFixed(decimals)}°`;
}

export function formatWind(kmh: number, unit: TempUnit): string {
  if (unit === 'F') return `${(kmh * 0.621371).toFixed(0)} mph`;
  return `${Math.round(kmh)} km/h`;
}

export function formatVisibility(meters: number, unit: TempUnit): string {
  if (unit === 'F') return `${(meters / 1609.34).toFixed(1)} mi`;
  return `${(meters / 1000).toFixed(1)} km`;
}

export function compassDirection(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 22.5) % 16;
  return dirs[idx];
}

export function getWmoDescription(code: number, lang: AppLang = 'en'): string {
  const en: Record<number, string> = {
    0: 'Clear sky',
    1: 'Mainly clear',
    2: 'Partly cloudy',
    3: 'Overcast',
    45: 'Fog',
    48: 'Rime fog',
    51: 'Light drizzle',
    53: 'Moderate drizzle',
    55: 'Dense drizzle',
    56: 'Freezing drizzle',
    57: 'Heavy freezing drizzle',
    61: 'Slight rain',
    63: 'Moderate rain',
    65: 'Heavy rain',
    66: 'Freezing rain',
    67: 'Heavy freezing rain',
    71: 'Slight snow',
    73: 'Moderate snow',
    75: 'Heavy snow',
    77: 'Snow grains',
    80: 'Rain showers',
    81: 'Moderate showers',
    82: 'Violent showers',
    85: 'Snow showers',
    86: 'Heavy snow showers',
    95: 'Thunderstorm',
    96: 'Storm with hail',
    99: 'Severe hailstorm',
  };
  const ta: Record<number, string> = {
    0: 'தெளிவான வானம்',
    1: 'பெரும்பாலும் தெளிவு',
    2: 'பகுதி மேகமூட்டம்',
    3: 'அடர் மேகமூட்டம்',
    45: 'பனிமூட்டம்',
    48: 'உறை பனிமூட்டம்',
    51: 'லேசான தூறல்',
    53: 'மிதமான தூறல்',
    55: 'அடர் தூறல்',
    56: 'உறை தூறல்',
    57: 'கடும் உறை தூறல்',
    61: 'லேசான மழை',
    63: 'மிதமான மழை',
    65: 'கனமழை',
    66: 'உறை மழை',
    67: 'கடும் உறை மழை',
    71: 'லேசான பனிப்பொழிவு',
    73: 'மிதமான பனிப்பொழிவு',
    75: 'கடும் பனிப்பொழிவு',
    77: 'பனித் துகள்கள்',
    80: 'மழைச் சாரல்',
    81: 'மிதமான மழைச் சாரல்',
    82: 'பலத்த மழைச் சாரல்',
    85: 'பனிச் சாரல்',
    86: 'கடும் பனிச் சாரல்',
    95: 'இடியுடன் மழை',
    96: 'ஆலங்கட்டி இடிமழை',
    99: 'கடும் ஆலங்கட்டி மழை',
  };
  return (lang === 'ta' ? ta : en)[code] ?? (lang === 'ta' ? 'மாறுபட்ட வானிலை' : 'Variable weather');
}

export function getHeroGradient(code: number, isDay: number): string {
  if ([95, 96, 99].includes(code)) {
    return 'from-[#101829] via-[#17223d] to-[#0b1222]';
  }
  if (code >= 51 && code <= 86) {
    return isDay
      ? 'from-[#0e2038] via-[#122b4a] to-[#0b1526]'
      : 'from-[#091224] via-[#101e38] to-[#080f1c]';
  }
  if (code === 0 || code === 1) {
    return isDay
      ? 'from-[#0c2647] via-[#0f3460] to-[#0a1628]'
      : 'from-[#070e20] via-[#0c1933] to-[#060b16]';
  }
  return 'from-[#0d192e] via-[#12233f] to-[#0a1222]';
}

export function getUvLabel(uv: number, lang: AppLang = 'en'): string {
  if (uv < 3) return lang === 'ta' ? 'குறைவு' : 'Low';
  if (uv < 6) return lang === 'ta' ? 'மிதமானது' : 'Moderate';
  if (uv < 8) return lang === 'ta' ? 'அதிகம்' : 'High';
  if (uv < 11) return lang === 'ta' ? 'மிக அதிகம்' : 'Very High';
  return lang === 'ta' ? 'தீவிரம்' : 'Extreme';
}

export function formatHourLabel(isoLocal: string): string {
  const part = isoLocal.split('T')[1];
  if (!part) return isoLocal;
  const hour = Number(part.slice(0, 2));
  if (!Number.isFinite(hour)) return part.slice(0, 5);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12} ${ampm}`;
}

export function formatTimeOnly(isoLocal: string): string {
  const part = isoLocal.split('T')[1];
  if (!part) return isoLocal;
  const [hStr, mStr] = part.split(':');
  const h = Number(hStr);
  if (!Number.isFinite(h)) return part.slice(0, 5);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${mStr.slice(0, 2)} ${ampm}`;
}

export function formatDayName(isoDate: string, idx: number, lang: AppLang = 'en'): string {
  if (idx === 0) return lang === 'ta' ? 'இன்று' : 'Today';
  if (idx === 1) return lang === 'ta' ? 'நாளை' : 'Tomorrow';
  const dt = new Date(isoDate + 'T12:00:00');
  return dt.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export function formatShortWeekday(isoDate: string, idx: number, lang: AppLang = 'en'): string {
  if (idx === 0) return lang === 'ta' ? 'இன்று' : 'Today';
  const dt = new Date(isoDate + 'T12:00:00');
  return dt.toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-US', { weekday: 'short' });
}

export function formatUpdatedTime(isoUtc: string): string {
  try {
    return new Date(isoUtc).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  } catch {
    return isoUtc;
  }
}

export function exportWeatherReportCsv(weather: WeatherPayload, unit: TempUnit): string {
  const unitLabel = unit === 'F' ? 'F' : 'C';
  const lines = [
    `# SKYCAST AI Weather Forecast Report`,
    `# Location: ${weather.location.name}, ${weather.location.country}`,
    `# Coordinates: ${weather.location.latitude}, ${weather.location.longitude}`,
    `# Source: ${weather.source}`,
    `# Updated: ${weather.fetchedAt}`,
    ``,
    `Date,Condition,High (${unitLabel}),Low (${unitLabel}),Rain Prob (%),Precip (mm),Wind Max (km/h),Gusts Max (km/h),Humidity Mean (%),UV Max,Sunrise,Sunset`,
  ];
  for (const d of weather.daily) {
    lines.push(
      [
        d.date,
        `"${getWmoDescription(d.weatherCode)}"`,
        convertTemp(d.tempMax, unit).toFixed(1),
        convertTemp(d.tempMin, unit).toFixed(1),
        d.precipProbabilityMax,
        d.precipitationSum.toFixed(1),
        d.windSpeedMax.toFixed(1),
        d.windGustsMax.toFixed(1),
        d.humidityMean,
        d.uvIndexMax.toFixed(1),
        d.sunrise.split('T')[1] ?? d.sunrise,
        d.sunset.split('T')[1] ?? d.sunset,
      ].join(',')
    );
  }
  return lines.join('\n');
}

export function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
