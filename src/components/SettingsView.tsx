import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bell, Download, Globe, Moon, Sun, Trash2 } from 'lucide-react';
import type { AppLang, GeoLocation, TempUnit, WeatherPayload } from '../types';
import { STRINGS } from '../utils/i18n';
import {
  convertTemp,
  exportWeatherReportCsv,
  formatTemp,
  formatWind,
  getWmoDescription,
  triggerDownload,
} from '../utils/weather';

interface SettingsViewProps {
  activeWeather: WeatherPayload | null;
  savedCities: GeoLocation[];
  onSelectCity: (loc: GeoLocation) => void;
  onRemoveCity: (loc: GeoLocation) => void;
  unit: TempUnit;
  onUnitChange: (unit: TempUnit) => void;
  lang: AppLang;
  onLangChange: (lang: AppLang) => void;
  isDark: boolean;
  onThemeChange: (dark: boolean) => void;
  notificationsEnabled: boolean;
  onEnableNotifications: () => void;
}

export function SettingsView({
  activeWeather,
  savedCities,
  onSelectCity,
  onRemoveCity,
  unit,
  onUnitChange,
  lang,
  onLangChange,
  isDark,
  onThemeChange,
  notificationsEnabled,
  onEnableNotifications,
}: SettingsViewProps) {
  const t = STRINGS[lang];
  const [compareData, setCompareData] = useState<WeatherPayload[]>([]);
  const [loadingCompare, setLoadingCompare] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function loadAll() {
      if (savedCities.length === 0) {
        setCompareData([]);
        return;
      }
      setLoadingCompare(true);
      try {
        const results = await Promise.all(
          savedCities.slice(0, 6).map(async (city) => {
            const qs = new URLSearchParams({
              lat: String(city.latitude),
              lon: String(city.longitude),
              name: city.name,
              country: city.country,
            });
            const res = await fetch(`/api/weather?${qs.toString()}`);
            if (!res.ok) return null;
            return (await res.json()) as WeatherPayload;
          })
        );
        if (!cancelled) {
          setCompareData(results.filter((x): x is WeatherPayload => x !== null));
        }
      } finally {
        if (!cancelled) setLoadingCompare(false);
      }
    }
    loadAll();
    return () => {
      cancelled = true;
    };
  }, [savedCities]);

  const chartData = compareData.map((w) => ({
    city: w.location.name,
    temp: Number(convertTemp(w.current.temperature, unit).toFixed(1)),
    humidity: Math.round(w.current.humidity),
    rainProb: w.current.precipProbability,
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

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">{t.navSettings}</h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Display preferences, bilingual controls, downloadable reports, and live city comparison.
        </p>
      </div>

      {/* Preferences */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">{t.temperatureUnit}</p>
          <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
            {(['C', 'F'] as TempUnit[]).map((u) => (
              <button
                key={u}
                onClick={() => onUnitChange(u)}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  unit === u
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                °{u}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Appearance</p>
          <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
            <button
              onClick={() => onThemeChange(true)}
              className={`flex-1 py-2 text-xs font-medium rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                isDark ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-500'
              }`}
            >
              <Moon className="w-3.5 h-3.5" /> Dark
            </button>
            <button
              onClick={() => onThemeChange(false)}
              className={`flex-1 py-2 text-xs font-medium rounded-md inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                !isDark ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-400'
              }`}
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5" /> {t.language}
          </p>
          <div className="flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
            <button
              onClick={() => onLangChange('en')}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                lang === 'en' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              English
            </button>
            <button
              onClick={() => onLangChange('ta')}
              className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                lang === 'ta' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              தமிழ்
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5 flex flex-col justify-between">
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">Alerts &amp; Reports</p>
          <button
            onClick={onEnableNotifications}
            className={`w-full py-2 px-3 rounded-lg text-xs font-medium border inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
              notificationsEnabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{notificationsEnabled ? t.notificationsActive : 'Enable Alerts'}</span>
          </button>
        </div>
      </div>

      {/* Saved Cities & Live Comparison */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {t.savedCities} &amp; {t.cityComparison}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any saved location to switch the active dashboard. Comparison metrics are fetched live from Open-Meteo.
            </p>
          </div>
          {activeWeather && (
            <div className="flex items-center gap-2">
              <button
                onClick={() =>
                  triggerDownload(
                    `skycast_${activeWeather.location.name.toLowerCase().replace(/\s+/g, '_')}.csv`,
                    exportWeatherReportCsv(activeWeather, unit),
                    'text/csv'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> {t.downloadCsv}
              </button>
              <button
                onClick={() =>
                  triggerDownload(
                    `skycast_${activeWeather.location.name.toLowerCase().replace(/\s+/g, '_')}.json`,
                    JSON.stringify(activeWeather, null, 2),
                    'application/json'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> {t.downloadJson}
              </button>
            </div>
          )}
        </div>

        {loadingCompare && compareData.length === 0 ? (
          <div className="h-44 rounded-xl bg-slate-100 dark:bg-slate-900/60 animate-pulse" />
        ) : compareData.length > 0 ? (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-7 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-3 text-left">City</th>
                    <th className="py-2.5 px-3 text-right">Temp</th>
                    <th className="py-2.5 px-3 text-right">Humidity</th>
                    <th className="py-2.5 px-3 text-right">Wind</th>
                    <th className="py-2.5 px-3 text-left">Condition</th>
                    <th className="py-2.5 px-2 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/70 dark:divide-slate-800/70">
                  {compareData.map((w) => (
                    <tr key={`${w.location.latitude}-${w.location.longitude}`} className="hover:bg-slate-50 dark:hover:bg-slate-900/40">
                      <td className="py-2.5 px-3">
                        <button
                          onClick={() => onSelectCity(w.location)}
                          className="font-medium text-sky-600 dark:text-sky-400 hover:underline text-left cursor-pointer"
                        >
                          {w.location.name}
                        </button>
                        <p className="text-[11px] text-slate-500">{w.location.country}</p>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                        {formatTemp(w.current.temperature, unit, 1)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums">
                        {Math.round(w.current.humidity)}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatWind(w.current.windSpeed, unit)}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300">
                        {getWmoDescription(w.current.weatherCode, lang)}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <button
                          onClick={() => onRemoveCity(w.location)}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
                          title={t.remove}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="xl:col-span-5 h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                  <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="city" tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="temp" name={`Temp (°${unit})`} fill="#3B82F6" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="rainProb" name="Rain %" fill="#0EA5E9" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Save cities from the dashboard to compare live conditions side by side.
          </p>
        )}
      </section>

      {/* Architecture / Python Backend Note */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Deployment Stack &amp; Python ML Suite
        </h3>
        <p>
          This live web interface serves Open-Meteo real-time forecasts, Open-Meteo ERA5 historical archives, RainViewer live radar frames, NOAA/NWS &amp; GDACS official alert feeds, and Gemini API conversations through the Express backend.
        </p>
        <p className="font-mono text-slate-500 dark:text-slate-400">{t.pythonSuiteNote}</p>
      </section>
    </div>
  );
}
