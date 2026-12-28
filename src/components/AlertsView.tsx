import { AlertTriangle, Bell, ExternalLink, RefreshCw, ShieldCheck } from 'lucide-react';
import type { AlertItem, AlertsResponse, AppLang, GeoLocation } from '../types';
import { STRINGS } from '../utils/i18n';
import { formatUpdatedTime } from '../utils/weather';

interface AlertsViewProps {
  location: GeoLocation;
  alertsData: AlertsResponse | null;
  loading: boolean;
  error: string | null;
  lang: AppLang;
  notificationsEnabled: boolean;
  onEnableNotifications: () => void;
  onRefresh: () => void;
}

const SEVERITY_LABEL: Record<AlertItem['severity'], { text: string; className: string }> = {
  extreme: { text: 'Extreme Risk', className: 'text-red-500 dark:text-red-400' },
  severe: { text: 'Severe Alert', className: 'text-orange-500 dark:text-orange-400' },
  moderate: { text: 'Moderate Watch', className: 'text-amber-600 dark:text-amber-400' },
  advisory: { text: 'Advisory', className: 'text-sky-600 dark:text-sky-400' },
};

export function AlertsView({
  location,
  alertsData,
  loading,
  error,
  lang,
  notificationsEnabled,
  onEnableNotifications,
  onRefresh,
}: AlertsViewProps) {
  const t = STRINGS[lang];
  const officialAlerts = (alertsData?.alerts ?? []).filter((a) => a.isOfficial);
  const autoAdvisories = (alertsData?.alerts ?? []).filter((a) => !a.isOfficial);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            {t.navAlerts} — {location.name}
          </h2>
          <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
            {alertsData
              ? `Checked ${formatUpdatedTime(alertsData.checkedAt)} · Sources: ${alertsData.checkedSources.join(', ') || 'None reachable'}`
              : 'Monitoring official warning feeds and forecast thresholds'}
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onEnableNotifications}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              notificationsEnabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Bell className="w-3.5 h-3.5" />
            <span>{notificationsEnabled ? t.notificationsActive : t.enableNotifications}</span>
          </button>
          <button
            onClick={onRefresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{t.refresh}</span>
          </button>
        </div>
      </div>

      {/* Scientific responsibility notice */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1222] px-4 py-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
        <strong>Verification Notice:</strong> Automated forecast threshold advisories below are derived directly from Open-Meteo numerical forecasts and are <strong>not</strong> official government warnings. For cyclones, flash floods, or severe thunderstorms, always confirm bulletins from your national meteorological agency (IMD, NOAA/NWS, JMA, or Met Office).
      </div>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-600 dark:text-red-300">
          {error}
        </div>
      )}

      {loading && !alertsData ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-32 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 animate-pulse" />
          ))}
        </div>
      ) : officialAlerts.length === 0 && autoAdvisories.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-10 text-center">
          <ShieldCheck className="w-10 h-10 text-emerald-500 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{t.noAlertsTitle}</h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {t.noAlertsBody}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {officialAlerts.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.officialAlert} ({officialAlerts.length})
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {officialAlerts.map((alert) => {
                  const sev = SEVERITY_LABEL[alert.severity];
                  return (
                    <article
                      key={alert.id}
                      className="rounded-2xl border border-orange-500/35 bg-white dark:bg-[#0B1222] p-5 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs font-mono mb-2">
                          <span className={`font-semibold flex items-center gap-1.5 ${sev.className}`}>
                            <AlertTriangle className="w-3.5 h-3.5" /> {sev.text}
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">{t.officialAlert}</span>
                        </div>
                        <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {alert.title}
                        </h4>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {alert.description}
                        </p>
                      </div>
                      <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-500 dark:text-slate-400">
                        <span>
                          {alert.source} · Issued {new Date(alert.issuedAt).toLocaleString()}
                        </span>
                        {alert.url && (
                          <a
                            href={alert.url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Bulletin <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          )}

          {autoAdvisories.length > 0 && (
            <section className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.automatedAdvisory} ({autoAdvisories.length})
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {autoAdvisories.map((alert) => {
                  const sev = SEVERITY_LABEL[alert.severity];
                  return (
                    <article
                      key={alert.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-5 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 text-xs font-mono mb-2">
                          <span className={`font-semibold ${sev.className}`}>{sev.text}</span>
                          <span className="text-slate-500 dark:text-slate-400">Non-official</span>
                        </div>
                        <h4 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          {alert.title}
                        </h4>
                        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {alert.description}
                        </p>
                      </div>
                      <p className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-500 dark:text-slate-400">
                        {alert.source} · Evaluated {formatUpdatedTime(alert.issuedAt)}
                      </p>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
