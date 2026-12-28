import { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertCircle } from 'lucide-react';
import type { AppLang, GeoLocation, HistoryPayload, TempUnit } from '../types';
import { STRINGS } from '../utils/i18n';
import { convertTemp, formatTemp } from '../utils/weather';

interface HistoryViewProps {
  location: GeoLocation;
  unit: TempUnit;
  lang: AppLang;
  isDark: boolean;
}

export function HistoryView({ location, unit, lang, isDark }: HistoryViewProps) {
  const t = STRINGS[lang];
  const [days, setDays] = useState<30 | 90 | 180>(90);
  const [data, setData] = useState<HistoryPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetch(
      `/api/history?lat=${location.latitude}&lon=${location.longitude}&days=${days}&name=${encodeURIComponent(location.name)}&country=${encodeURIComponent(location.country)}`
    )
      .then(async (r) => {
        const json = await r.json();
        if (!r.ok) throw new Error(json.error || `HTTP ${r.status}`);
        return json as HistoryPayload;
      })
      .then((payload) => {
        if (!cancelled) setData(payload);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load archive data.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [location.latitude, location.longitude, location.name, location.country, days]);

  const axisColor = isDark ? '#94a3b8' : '#475569';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(15,23,42,0.08)';
  const tooltipStyle = {
    backgroundColor: isDark ? '#0d1526' : '#ffffff',
    borderColor: isDark ? 'rgba(148,163,184,0.22)' : 'rgba(15,23,42,0.12)',
    color: isDark ? '#f1f5f9' : '#0f172a',
    borderRadius: '10px',
    fontSize: '12px',
  };

  const chartDays = (data?.days ?? []).map((d) => ({
    date: d.date.slice(5),
    mean: Number(convertTemp(d.tempMean, unit).toFixed(1)),
    max: Number(convertTemp(d.tempMax, unit).toFixed(1)),
    min: Number(convertTemp(d.tempMin, unit).toFixed(1)),
    precip: d.precipitation,
  }));

  const evalTempSeries = (data?.ml?.tempRegression.predictions ?? []).map((p) => ({
    date: p.date.slice(5),
    actual: Number(convertTemp(p.actual, unit).toFixed(1)),
    predicted: Number(convertTemp(p.predicted, unit).toFixed(1)),
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {t.navHistory} — {location.name}
          </h2>
          <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
            {data
              ? `${data.source} · ${data.startDate} to ${data.endDate}`
              : 'Loading historical reanalysis archive...'}
          </p>
        </div>

        <div className="flex items-center p-1 rounded-lg bg-slate-200/70 dark:bg-slate-800/80">
          {([30, 90, 180] as const).map((val) => (
            <button
              key={val}
              onClick={() => setDays(val)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                days === val
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {val} Days
            </button>
          ))}
        </div>
      </div>

      {/* Scientific disclaimer */}
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
        <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
        <p className="leading-relaxed">
          {t.mlCaveat} {t.pythonSuiteNote}
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 animate-pulse" />
          ))}
        </div>
      ) : data ? (
        <>
          {/* Historical Summary Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Mean Temperature', value: formatTemp(data.summary.avgTemp, unit, 1), sub: `Range ${formatTemp(data.summary.minTemp, unit)} – ${formatTemp(data.summary.maxTemp, unit)}` },
              { label: 'Cumulative Rainfall', value: `${data.summary.totalPrecip.toFixed(1)} mm`, sub: `${data.summary.rainyDays} rainy days (>=1 mm)` },
              { label: 'Average Humidity', value: `${data.summary.avgHumidity.toFixed(1)}%`, sub: `${days}-day archive mean` },
              { label: 'Avg Max Wind', value: `${data.summary.avgWind.toFixed(1)} km/h`, sub: 'Daily peak 10m wind' },
            ].map((card) => (
              <div key={card.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-4">
                <p className="text-xs text-slate-500 dark:text-slate-400">{card.label}</p>
                <p className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {card.value}
                </p>
                <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">{card.sub}</p>
              </div>
            ))}
          </div>

          {/* Historical Time Series */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Historical Temperature Envelope (°{unit})
              </h3>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartDays} margin={{ top: 6, right: 10, left: -18, bottom: 0 }}>
                    <defs>
                      <linearGradient id="histTemp" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: axisColor, fontSize: 11 }} minTickGap={22} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} />
                    <Area type="monotone" dataKey="max" stroke="#F59E0B" fill="none" strokeWidth={1.3} name="High" />
                    <Area type="monotone" dataKey="mean" stroke="#3B82F6" fill="url(#histTemp)" strokeWidth={2} name="Mean" />
                    <Area type="monotone" dataKey="min" stroke="#38BDF8" fill="none" strokeWidth={1.3} name="Low" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-4">
                Observed Daily Precipitation (mm)
              </h3>
              <div className="h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartDays} margin={{ top: 6, right: 10, left: -18, bottom: 0 }}>
                    <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="date" tick={{ fill: axisColor, fontSize: 11 }} minTickGap={22} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={tooltipStyle} formatter={(v: any) => [`${v} mm`, 'Precipitation']} />
                    <Bar dataKey="precip" fill="#0EA5E9" radius={[3, 3, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </section>
          </div>

          {/* Statistical ML Baseline Evaluation */}
          {data.ml && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {t.mlBaselineTitle}
                </h3>
                <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
                  Chronological split: {data.ml.tempRegression.trainSamples} train / {data.ml.tempRegression.testSamples} test days
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-4 space-y-2">
                  <p className="text-xs font-mono text-sky-600 dark:text-sky-400">Temperature Regression</p>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{data.ml.tempRegression.modelName}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums text-xs">
                    <div>
                      <span className="text-slate-500 block">MAE</span>
                      <strong>{data.ml.tempRegression.mae}°C</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">RMSE</span>
                      <strong>{data.ml.tempRegression.rmse}°C</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">R²</span>
                      <strong>{data.ml.tempRegression.r2}</strong>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-4 space-y-2">
                  <p className="text-xs font-mono text-sky-600 dark:text-sky-400">Rainfall Occurrence Baseline</p>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{data.ml.rainfallClassification.modelName}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums text-xs">
                    <div>
                      <span className="text-slate-500 block">Accuracy</span>
                      <strong>{data.ml.rainfallClassification.accuracy}%</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Precision</span>
                      <strong>{data.ml.rainfallClassification.precision}%</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Recall</span>
                      <strong>{data.ml.rainfallClassification.recall}%</strong>
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-4 space-y-2">
                  <p className="text-xs font-mono text-sky-600 dark:text-sky-400">Humidity Forecasting</p>
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{data.ml.humidityRegression.modelName}</p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800 font-mono tabular-nums text-xs">
                    <div>
                      <span className="text-slate-500 block">MAE</span>
                      <strong>{data.ml.humidityRegression.mae}%</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">RMSE</span>
                      <strong>{data.ml.humidityRegression.rmse}%</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">R²</span>
                      <strong>{data.ml.humidityRegression.r2}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5">
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                    Held-Out Test Set: Actual vs Predicted Mean Temp (°{unit})
                  </h4>
                  <div className="h-[220px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={evalTempSeries} margin={{ top: 6, right: 12, left: -18, bottom: 0 }}>
                        <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="date" tick={{ fill: axisColor, fontSize: 11 }} minTickGap={18} axisLine={false} tickLine={false} />
                        <YAxis tick={{ fill: axisColor, fontSize: 11 }} axisLine={false} tickLine={false} />
                        <Tooltip contentStyle={tooltipStyle} />
                        <Line type="monotone" dataKey="actual" stroke="#38BDF8" strokeWidth={2} dot={false} name="Actual" />
                        <Line type="monotone" dataKey="predicted" stroke="#F59E0B" strokeWidth={2} strokeDasharray="4 4" dot={false} name="Predicted" />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5 flex flex-col justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
                      Standardized Feature Weights
                    </h4>
                    <div className="space-y-2.5 text-xs">
                      {data.ml.tempRegression.featureWeights.map((fw) => (
                        <div key={fw.feature} className="flex items-center justify-between gap-2">
                          <span className="text-slate-600 dark:text-slate-300 truncate">{fw.feature}</span>
                          <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                            {fw.weight >= 0 ? '+' : ''}
                            {fw.weight.toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                    <p className="text-slate-500 dark:text-slate-400">Exploratory Next-Step Estimate</p>
                    <p className="mt-1 font-mono text-slate-900 dark:text-slate-100">
                      {formatTemp(data.ml.nextDayEstimate.expectedTempMean, unit, 1)} ·{' '}
                      {data.ml.nextDayEstimate.expectedHumidity}% RH ·{' '}
                      {data.ml.nextDayEstimate.expectedRainChance}% rain ·{' '}
                      {data.ml.nextDayEstimate.predictedClass}
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
