import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  Cloud,
  Droplets,
  Eye,
  Gauge,
  MessageSquare,
  Sun,
  Sunrise,
  Sunset,
  Wind,
} from 'lucide-react';
import type { AlertItem, AppLang, NavSection, TempUnit, WeatherPayload } from '../types';
import { STRINGS } from '../utils/i18n';
import {
  compassDirection,
  convertTemp,
  formatDayName,
  formatHourLabel,
  formatTemp,
  formatTempValue,
  formatTimeOnly,
  formatUpdatedTime,
  formatVisibility,
  formatWind,
  getHeroGradient,
  getUvLabel,
  getWmoDescription,
} from '../utils/weather';
import { WeatherIcon } from './WeatherIcon';

interface DashboardViewProps {
  weather: WeatherPayload;
  alerts: AlertItem[];
  unit: TempUnit;
  lang: AppLang;
  isDark: boolean;
  isSaved: boolean;
  onToggleSave: () => void;
  onNavigate: (section: NavSection) => void;
  onAskAboutCurrent: (prompt: string) => void;
}

export function DashboardView({
  weather,
  alerts,
  unit,
  lang,
  isDark,
  isSaved,
  onToggleSave,
  onNavigate,
  onAskAboutCurrent,
}: DashboardViewProps) {
  const t = STRINGS[lang];
  const { current, daily, hourly, yesterday, location } = weather;
  const today = daily[0];

  const hourly24 = hourly.slice(0, 24).map((h) => ({
    label: formatHourLabel(h.time),
    temp: Number(convertTemp(h.temperature, unit).toFixed(1)),
    rainProb: h.precipProbability,
    precip: h.precipitation,
    wind: unit === 'F' ? Number((h.windSpeed * 0.621371).toFixed(1)) : Number(h.windSpeed.toFixed(1)),
    gust: unit === 'F' ? Number((h.windGusts * 0.621371).toFixed(1)) : Number(h.windGusts.toFixed(1)),
  }));

  const sevenDays = daily.slice(0, 7);
  const weekMin = Math.min(...sevenDays.map((d) => d.tempMin));
  const weekMax = Math.max(...sevenDays.map((d) => d.tempMax));
  const span = Math.max(weekMax - weekMin, 1);

  const axisColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0d1526' : '#ffffff',
    borderColor: isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)',
    color: isDark ? '#f1f5f9' : '#0f172a',
    borderRadius: '10px',
    fontSize: '12px',
  };

  const windUnitLabel = unit === 'F' ? 'mph' : 'km/h';
  const tempDiffYesterday = yesterday && today ? today.tempMax - yesterday.tempMax : 0;

  return (
    <div className="space-y-6">
      {/* Alert banner only when active alerts exist */}
      {alerts.length > 0 && (
        <button
          onClick={() => onNavigate('alerts')}
          className="w-full text-left flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl border border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/15 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-amber-800 dark:text-amber-200 truncate">
                {alerts[0].title}
                {alerts.length > 1 ? ` (+${alerts.length - 1} more)` : ''}
              </p>
              <p className="text-xs text-amber-700/90 dark:text-amber-300/80 truncate">
                {alerts[0].isOfficial ? t.officialAlert : t.automatedAdvisory} · {alerts[0].source}
              </p>
            </div>
          </div>
          <span className="text-xs font-medium text-amber-800 dark:text-amber-200 flex items-center gap-1 whitespace-nowrap shrink-0">
            View Alerts <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      )}

      {/* Hero Current Conditions Card + Right Summary Metrics */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
        <div
          className={`xl:col-span-7 relative overflow-hidden rounded-2xl border border-slate-200/20 dark:border-slate-700/50 bg-gradient-to-br ${getHeroGradient(
            current.weatherCode,
            current.isDay
          )} text-white p-6 flex flex-col justify-between min-h-[260px]`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-sky-200/80 font-mono tabular-nums tracking-wide">
                {t.forecastLabel} · {location.latitude.toFixed(2)}°N, {location.longitude.toFixed(2)}°E
              </p>
              <h2 className="mt-1 text-2xl sm:text-3xl font-semibold tracking-tight text-white truncate">
                {location.name}
              </h2>
              <p className="text-sm text-slate-200/80 truncate">
                {[location.admin1, location.country].filter(Boolean).join(', ')}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={onToggleSave}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-white/10 hover:bg-white/20 text-white border border-white/15 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={isSaved ? 'Remove from saved cities' : t.addCurrentCity}
              >
                {isSaved ? <BookmarkCheck className="w-3.5 h-3.5 text-sky-300" /> : <Bookmark className="w-3.5 h-3.5" />}
                <span>{isSaved ? 'Saved' : t.addCurrentCity}</span>
              </button>
              <button
                onClick={() => onAskAboutCurrent(`Give me a detailed weather briefing and outdoor recommendation for ${location.name}.`)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>Ask AI</span>
              </button>
            </div>
          </div>

          <div className="my-5 flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <WeatherIcon code={current.weatherCode} isDay={current.isDay} size={76} />
              <div>
                <div className="text-5xl sm:text-6xl font-semibold font-mono tabular-nums tracking-tight leading-none">
                  {formatTempValue(current.temperature, unit, 1)}
                  <span className="text-2xl font-normal text-sky-200/80 align-top ml-1">{unit}</span>
                </div>
                <p className="mt-2 text-base font-medium text-sky-100">
                  {getWmoDescription(current.weatherCode, lang)}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 text-sm text-sky-100/90 font-mono tabular-nums">
              <p>
                {t.feelsLike}: <strong className="text-white">{formatTemp(current.feelsLike, unit, 1)}</strong>
              </p>
              {today && (
                <p>
                  H: <strong className="text-white">{formatTemp(today.tempMax, unit)}</strong>
                  <span className="mx-2 text-sky-200/50">·</span>
                  L: <strong className="text-white">{formatTemp(today.tempMin, unit)}</strong>
                </p>
              )}
              <p>
                {t.rainChance}: <strong className="text-white">{current.precipProbability}%</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/10 text-xs text-sky-200/75 font-mono tabular-nums">
            <span>{weather.source}</span>
            <span>
              {t.lastUpdated}: {formatUpdatedTime(weather.fetchedAt)}
            </span>
          </div>
        </div>

        {/* 6 Precision Telemetry Tiles */}
        <div className="xl:col-span-5 grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-2 gap-3.5">
          {[
            {
              label: t.humidity,
              value: `${Math.round(current.humidity)}%`,
              sub: today ? `Mean ${Math.round(today.humidityMean)}%` : undefined,
              icon: Droplets,
            },
            {
              label: t.wind,
              value: formatWind(current.windSpeed, unit),
              sub: `${compassDirection(current.windDirection)} · ${t.gusts} ${formatWind(current.windGusts, unit)}`,
              icon: Wind,
            },
            {
              label: t.pressure,
              value: `${Math.round(current.pressure)} hPa`,
              sub: `Surface ${Math.round(current.surfacePressure)} hPa`,
              icon: Gauge,
            },
            {
              label: t.uvIndex,
              value: current.uvIndex.toFixed(1),
              sub: getUvLabel(current.uvIndex, lang),
              icon: Sun,
            },
            {
              label: t.visibility,
              value: formatVisibility(current.visibility, unit),
              sub: `${t.cloudCover} ${current.cloudCover}%`,
              icon: Eye,
            },
            {
              label: `${t.sunrise} / ${t.sunset}`,
              value: today ? formatTimeOnly(today.sunrise) : '--',
              sub: today ? `${t.sunset} ${formatTimeOnly(today.sunset)}` : undefined,
              icon: Sunrise,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-4 flex flex-col justify-between"
              >
                <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                  <span className="truncate">{item.label}</span>
                  <Icon className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                </div>
                <div className="mt-2 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {item.value}
                </div>
                {item.sub && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums truncate">
                    {item.sub}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* 24-Hour Horizontal Forecast Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            {t.hourlyForecast}
          </h3>
          <button
            onClick={() => onNavigate('forecast')}
            className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.extendedForecast} →
          </button>
        </div>

        <div className="flex gap-2.5 overflow-x-auto pb-2">
          {hourly.slice(0, 24).map((h, i) => (
            <div
              key={h.time}
              className={`min-w-[82px] shrink-0 rounded-xl px-3 py-3 text-center transition-colors border ${
                i === 0
                  ? 'border-sky-500/50 bg-sky-500/10'
                  : 'border-slate-200/70 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/40'
              }`}
            >
              <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
                {i === 0 ? 'Now' : formatHourLabel(h.time)}
              </p>
              <div className="my-2 flex justify-center">
                <WeatherIcon code={h.weatherCode} isDay={h.isDay} size={28} />
              </div>
              <p className="text-sm font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatTempValue(h.temperature, unit)}
              </p>
              <p className="mt-1 text-[11px] font-mono tabular-nums text-sky-600 dark:text-sky-400">
                {h.precipProbability}%
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Rain Probability + Wind Speed Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.rainProbabilityChart}
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">Next 24h · %</span>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={hourly24} margin={{ top: 4, right: 6, left: -20, bottom: 0 }}>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} interval={3} axisLine={false} tickLine={false} />
                <YAxis domain={[0, 100]} tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val: any) => [`${val}%`, 'Rain Chance']} />
                <Bar dataKey="rainProb" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.windSpeedChart}
            </h3>
            <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Sustained &amp; Gusts · {windUnitLabel}
            </span>
          </div>
          <div className="h-[220px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hourly24} margin={{ top: 4, right: 6, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="windFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} interval={3} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} formatter={(val: any, name: any) => [`${val} ${windUnitLabel}`, name === 'gust' ? 'Gusts' : 'Wind']} />
                <Area type="monotone" dataKey="gust" stroke="#64748B" strokeDasharray="4 4" fill="none" strokeWidth={1.5} />
                <Area type="monotone" dataKey="wind" stroke="#3B82F6" fill="url(#windFill)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* 7-Day Forecast + Yesterday Comparison */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <section className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {t.sevenDayForecast}
          </h3>
          <div className="divide-y divide-slate-200/80 dark:divide-slate-800/80">
            {sevenDays.map((d, i) => {
              const leftPct = ((d.tempMin - weekMin) / span) * 100;
              const widthPct = Math.max(((d.tempMax - d.tempMin) / span) * 100, 8);
              return (
                <div key={d.date} className="py-2.5 grid grid-cols-[110px_40px_48px_1fr_auto] sm:grid-cols-[135px_44px_56px_1fr_110px] items-center gap-3 text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                    {formatDayName(d.date, i, lang)}
                  </span>
                  <WeatherIcon code={d.weatherCode} isDay={1} size={26} />
                  <span className="text-xs font-mono tabular-nums text-sky-600 dark:text-sky-400">
                    {d.precipProbabilityMax}%
                  </span>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-9 text-right text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatTempValue(d.tempMin, unit)}
                    </span>
                    <div className="relative h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="absolute top-0 bottom-0 rounded-full bg-gradient-to-r from-sky-400 via-blue-500 to-amber-400"
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="w-9 text-xs font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                      {formatTempValue(d.tempMax, unit)}
                    </span>
                  </div>
                  <span className="hidden sm:block text-xs text-slate-500 dark:text-slate-400 truncate text-right">
                    {getWmoDescription(d.weatherCode, lang)}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
              {t.yesterdayComparison}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
              {yesterday ? `Observed ${yesterday.date} vs forecast today` : 'No previous-day record returned'}
            </p>

            {yesterday && today ? (
              <div className="space-y-3.5 text-sm">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Daytime High</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatTemp(yesterday.tempMax, unit)} → <strong>{formatTemp(today.tempMax, unit)}</strong>
                    <span className="ml-2 text-xs text-sky-600 dark:text-sky-400">
                      ({tempDiffYesterday >= 0 ? '+' : ''}
                      {(unit === 'F' ? tempDiffYesterday * 1.8 : tempDiffYesterday).toFixed(1)}°)
                    </span>
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Overnight Low</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatTemp(yesterday.tempMin, unit)} → <strong>{formatTemp(today.tempMin, unit)}</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Rainfall</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {yesterday.precipitationSum.toFixed(1)} mm → <strong>{today.precipitationSum.toFixed(1)} mm</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-200/70 dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">Peak Wind</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {formatWind(yesterday.windSpeedMax, unit)} → <strong>{formatWind(today.windSpeedMax, unit)}</strong>
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-400">Humidity Mean</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {Math.round(yesterday.humidityMean)}% → <strong>{Math.round(today.humidityMean)}%</strong>
                  </span>
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <Cloud className="w-4 h-4" />
                <span>Previous-day observations unavailable.</span>
              </div>
            )}
          </div>

          {today && (
            <div className="mt-6 pt-4 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              <span className="flex items-center gap-1.5">
                <Sunrise className="w-3.5 h-3.5 text-amber-400" />
                {formatTimeOnly(today.sunrise)}
              </span>
              <span className="flex items-center gap-1.5">
                <Sunset className="w-3.5 h-3.5 text-orange-400" />
                {formatTimeOnly(today.sunset)}
              </span>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
