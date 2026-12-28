import { useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import type { AppLang, TempUnit, WeatherPayload } from '../types';
import { STRINGS } from '../utils/i18n';
import {
  convertTemp,
  exportWeatherReportCsv,
  formatDayName,
  formatHourLabel,
  formatTemp,
  formatUpdatedTime,
  formatWind,
  getWmoDescription,
  triggerDownload,
} from '../utils/weather';
import { WeatherIcon } from './WeatherIcon';

interface ForecastViewProps {
  weather: WeatherPayload;
  unit: TempUnit;
  lang: AppLang;
  isDark: boolean;
}

export function ForecastView({ weather, unit, lang, isDark }: ForecastViewProps) {
  const t = STRINGS[lang];
  const [range, setRange] = useState<'7d' | '14d'>('7d');

  const days = range === '7d' ? weather.daily.slice(0, 7) : weather.daily.slice(0, 14);
  const hourlyChart = weather.hourly.slice(0, 48).map((h) => ({
    label: formatHourLabel(h.time),
    fullTime: h.time.replace('T', ' '),
    temp: Number(convertTemp(h.temperature, unit).toFixed(1)),
    feels: Number(convertTemp(h.feelsLike, unit).toFixed(1)),
    humidity: h.humidity,
    rainProb: h.precipProbability,
  }));

  const dailyChart = days.map((d, i) => ({
    day: i === 0 ? 'Today' : d.date.slice(5),
    high: Number(convertTemp(d.tempMax, unit).toFixed(1)),
    low: Number(convertTemp(d.tempMin, unit).toFixed(1)),
    rainMm: Number(d.precipitationSum.toFixed(1)),
  }));

  const axisColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0d1526' : '#ffffff',
    borderColor: isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)',
    color: isDark ? '#f1f5f9' : '#0f172a',
    borderRadius: '10px',
    fontSize: '12px',
  };

  const handleExportCsv = () => {
    const csv = exportWeatherReportCsv(weather, unit);
    triggerDownload(
      `skycast_${weather.location.name.toLowerCase().replace(/\s+/g, '_')}_forecast.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  const handleExportJson = () => {
    triggerDownload(
      `skycast_${weather.location.name.toLowerCase().replace(/\s+/g, '_')}_forecast.json`,
      JSON.stringify(weather, null, 2),
      'application/json'
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-mono text-sky-600 dark:text-sky-400">
            {t.forecastLabel} · {weather.source} · {t.lastUpdated} {formatUpdatedTime(weather.fetchedAt)}
          </p>
          <h2 className="mt-1 text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {weather.location.name} — {range === '7d' ? t.sevenDayForecast : t.extendedForecast}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
            <button
              onClick={() => setRange('7d')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                range === '7d'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              7 Days
            </button>
            <button
              onClick={() => setRange('14d')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                range === '14d'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              14 Days
            </button>
          </div>
          <button
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {t.tempTrendChart} ({range === '7d' ? '7 Days' : '14 Days'})
          </h3>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={dailyChart} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="day" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: any, n: any) => [`${v}°${unit}`, n === 'high' ? 'High' : 'Low']} />
                <Line type="monotone" dataKey="high" stroke="#F59E0B" strokeWidth={2.2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="low" stroke="#38BDF8" strokeWidth={2.2} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {t.humidityTrendChart} &amp; Rain Chance (48h)
          </h3>
          <div className="h-[240px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourlyChart} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                <defs>
                  <linearGradient id="humFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#14B8A6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#14B8A6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} interval={7} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v: any, n: any) => [`${v}%`, n === 'humidity' ? 'Humidity' : 'Rain Prob']} />
                <Area type="monotone" dataKey="humidity" stroke="#14B8A6" fill="url(#humFill)" strokeWidth={2} />
                <Area type="monotone" dataKey="rainProb" stroke="#3B82F6" fill="none" strokeDasharray="4 3" strokeWidth={1.6} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Daily Forecast Table */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Daily Meteorological Outlook
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Numerical forecast · Distinct from AI commentary
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 font-medium">
                <th className="py-3 px-4 text-left">Day</th>
                <th className="py-3 px-4 text-left">Condition</th>
                <th className="py-3 px-4 text-right">High / Low</th>
                <th className="py-3 px-4 text-right">Rain %</th>
                <th className="py-3 px-4 text-right">Precip</th>
                <th className="py-3 px-4 text-right">Humidity</th>
                <th className="py-3 px-4 text-right">Max Wind</th>
                <th className="py-3 px-4 text-right">UV Max</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
              {days.map((d, i) => (
                <tr key={d.date} className="hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-colors">
                  <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {formatDayName(d.date, i, lang)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5 text-slate-700 dark:text-slate-300">
                      <WeatherIcon code={d.weatherCode} isDay={1} size={24} />
                      <span className="whitespace-nowrap">{getWmoDescription(d.weatherCode, lang)}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">{formatTemp(d.tempMax, unit)}</span>
                    <span className="mx-1 text-slate-400">/</span>
                    <span className="text-slate-500 dark:text-slate-400">{formatTemp(d.tempMin, unit)}</span>
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-sky-600 dark:text-sky-400">
                    {d.precipProbabilityMax}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {d.precipitationSum.toFixed(1)} mm
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {Math.round(d.humidityMean)}%
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {formatWind(d.windSpeedMax, unit)}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                    {d.uvIndexMax.toFixed(1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
