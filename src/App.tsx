import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CloudSun,
  LayoutDashboard,
  LocateFixed,
  Map,
  Menu,
  MessageSquare,
  Moon,
  RefreshCw,
  Search,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import type {
  AlertsResponse,
  AppLang,
  ChatMessage,
  ChatThread,
  GeoLocation,
  NavSection,
  TempUnit,
  WeatherPayload,
} from './types';
import { STRINGS } from './utils/i18n';
import { DashboardView } from './components/DashboardView';
import { ChatView } from './components/ChatView';
import { ForecastView } from './components/ForecastView';
import { WeatherMapView } from './components/WeatherMapView';
import { AlertsView } from './components/AlertsView';
import { HistoryView } from './components/HistoryView';
import { SettingsView } from './components/SettingsView';

const DEFAULT_CITIES: GeoLocation[] = [
  { name: 'Chennai', admin1: 'Tamil Nadu', country: 'India', countryCode: 'IN', latitude: 13.0827, longitude: 80.2707, timezone: 'Asia/Kolkata' },
  { name: 'San Francisco', admin1: 'California', country: 'United States', countryCode: 'US', latitude: 37.7749, longitude: -122.4194, timezone: 'America/Los_Angeles' },
  { name: 'London', admin1: 'England', country: 'United Kingdom', countryCode: 'GB', latitude: 51.5072, longitude: -0.1276, timezone: 'Europe/London' },
  { name: 'Tokyo', admin1: 'Tokyo', country: 'Japan', countryCode: 'JP', latitude: 35.6762, longitude: 139.6503, timezone: 'Asia/Tokyo' },
];

function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [section, setSection] = useState<NavSection>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [unit, setUnit] = useState<TempUnit>(() => loadStorage<TempUnit>('skycast_unit', 'C'));
  const [lang, setLang] = useState<AppLang>(() => loadStorage<AppLang>('skycast_lang', 'en'));
  const [isDark, setIsDark] = useState<boolean>(() => loadStorage<boolean>('skycast_dark', true));
  const [savedCities, setSavedCities] = useState<GeoLocation[]>(() =>
    loadStorage<GeoLocation[]>('skycast_saved_cities', DEFAULT_CITIES)
  );
  const [activeLocation, setActiveLocation] = useState<GeoLocation>(() =>
    loadStorage<GeoLocation>('skycast_active_loc', DEFAULT_CITIES[0])
  );

  const [weather, setWeather] = useState<WeatherPayload | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [alertsData, setAlertsData] = useState<AlertsResponse | null>(null);
  const [alertsLoading, setAlertsLoading] = useState(false);
  const [alertsError, setAlertsError] = useState<string | null>(null);

  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(
    () => typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted'
  );

  // Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeoLocation[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  // Chat threads persisted in localStorage
  const [threads, setThreads] = useState<ChatThread[]>(() =>
    loadStorage<ChatThread[]>('skycast_chat_threads', [
      { id: 'default', title: 'Weather Assistant', updatedAt: new Date().toISOString(), messages: [] },
    ])
  );
  const [activeThreadId, setActiveThreadId] = useState<string>(() => threads[0]?.id ?? 'default');
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string | null>(null);

  const t = STRINGS[lang];

  // Sync dark class on <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    localStorage.setItem('skycast_dark', JSON.stringify(isDark));
  }, [isDark]);

  useEffect(() => {
    localStorage.setItem('skycast_unit', JSON.stringify(unit));
  }, [unit]);

  useEffect(() => {
    localStorage.setItem('skycast_lang', JSON.stringify(lang));
  }, [lang]);

  useEffect(() => {
    localStorage.setItem('skycast_saved_cities', JSON.stringify(savedCities));
  }, [savedCities]);

  useEffect(() => {
    localStorage.setItem('skycast_active_loc', JSON.stringify(activeLocation));
  }, [activeLocation]);

  useEffect(() => {
    localStorage.setItem('skycast_chat_threads', JSON.stringify(threads));
  }, [threads]);

  // Close search dropdown on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const loadWeatherAndAlerts = useCallback(async (loc: GeoLocation) => {
    setWeatherLoading(true);
    setWeatherError(null);
    setAlertsLoading(true);
    setAlertsError(null);
    try {
      const qs = new URLSearchParams({
        lat: String(loc.latitude),
        lon: String(loc.longitude),
        name: loc.name,
        country: loc.country,
        ...(loc.admin1 ? { admin1: loc.admin1 } : {}),
        ...(loc.countryCode ? { countryCode: loc.countryCode } : {}),
        ...(loc.timezone ? { timezone: loc.timezone } : {}),
      });
      const wRes = await fetch(`/api/weather?${qs.toString()}`);
      const wJson = await wRes.json();
      if (!wRes.ok) throw new Error(wJson.error || `Weather API HTTP ${wRes.status}`);
      setWeather(wJson as WeatherPayload);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Unable to fetch live weather data.');
    } finally {
      setWeatherLoading(false);
    }

    try {
      const aRes = await fetch(
        `/api/alerts?lat=${loc.latitude}&lon=${loc.longitude}&name=${encodeURIComponent(loc.name)}&country=${encodeURIComponent(loc.country)}`
      );
      const aJson = await aRes.json();
      if (!aRes.ok) throw new Error(aJson.error || `Alerts API HTTP ${aRes.status}`);
      const parsed = aJson as AlertsResponse;
      setAlertsData(parsed);

      if (
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted' &&
        parsed.alerts.some((a) => a.severity === 'extreme' || a.severity === 'severe')
      ) {
        const top = parsed.alerts[0];
        new Notification(`SKYCAST AI — ${top.title}`, { body: top.description.slice(0, 140) });
      }
    } catch (err) {
      setAlertsError(err instanceof Error ? err.message : 'Unable to check weather alerts.');
    } finally {
      setAlertsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWeatherAndAlerts(activeLocation);
  }, [activeLocation, loadWeatherAndAlerts]);

  // Debounced worldwide geocoding search
  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSearchResults([]);
      setSearchError(null);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Search failed');
        setSearchResults(data.results ?? []);
        setSearchOpen(true);
        setSearchError(data.results?.length ? null : `No locations found for "${q}".`);
      } catch (err) {
        setSearchError(err instanceof Error ? err.message : 'Geocoding error');
      }
    }, 320);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const handleDetectLocation = () => {
    if (!navigator.geolocation) {
      setWeatherError('Geolocation is not supported by your browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude } = pos.coords;
          const res = await fetch(`/api/reverse-geocode?lat=${latitude}&lon=${longitude}`);
          const data = await res.json();
          const loc: GeoLocation = data.location ?? {
            name: `${latitude.toFixed(2)}°, ${longitude.toFixed(2)}°`,
            country: 'Current Location',
            latitude,
            longitude,
            timezone: 'auto',
          };
          setActiveLocation(loc);
        } catch {
          setWeatherError('Failed to resolve your current coordinates.');
        } finally {
          setLocating(false);
        }
      },
      () => {
        setLocating(false);
        setWeatherError('Location access was denied. Please search for a city manually.');
      },
      { timeout: 10000 }
    );
  };

  const isSaved = savedCities.some(
    (c) =>
      Math.abs(c.latitude - activeLocation.latitude) < 0.05 &&
      Math.abs(c.longitude - activeLocation.longitude) < 0.05
  );

  const toggleSaveCity = () => {
    if (isSaved) {
      setSavedCities((prev) =>
        prev.filter(
          (c) =>
            !(
              Math.abs(c.latitude - activeLocation.latitude) < 0.05 &&
              Math.abs(c.longitude - activeLocation.longitude) < 0.05
            )
        )
      );
    } else {
      setSavedCities((prev) => [activeLocation, ...prev].slice(0, 12));
    }
  };

  const removeCity = (loc: GeoLocation) => {
    setSavedCities((prev) =>
      prev.filter(
        (c) => !(Math.abs(c.latitude - loc.latitude) < 0.05 && Math.abs(c.longitude - loc.longitude) < 0.05)
      )
    );
  };

  const enableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotificationsEnabled(perm === 'granted');
  };

  const handleUpdateThread = (id: string, messages: ChatMessage[], title?: string) => {
    setThreads((prev) =>
      prev.map((th) =>
        th.id === id
          ? {
              ...th,
              messages,
              title: title ?? th.title,
              updatedAt: new Date().toISOString(),
            }
          : th
      )
    );
  };

  const handleNewThread = () => {
    const id = `t-${Date.now()}`;
    const thread: ChatThread = {
      id,
      title: 'New Conversation',
      updatedAt: new Date().toISOString(),
      messages: [],
    };
    setThreads((prev) => [thread, ...prev].slice(0, 20));
    setActiveThreadId(id);
  };

  const handleDeleteThread = (id: string) => {
    setThreads((prev) => {
      const next = prev.filter((th) => th.id !== id);
      if (id === activeThreadId && next.length > 0) setActiveThreadId(next[0].id);
      return next.length > 0 ? next : [{ id: 'default', title: 'Weather Assistant', updatedAt: new Date().toISOString(), messages: [] }];
    });
  };

  const handleAskAboutCurrent = (prompt: string) => {
    setPendingChatPrompt(prompt);
    setSection('chat');
  };

  const alertCount = alertsData?.alerts.length ?? 0;

  const navItems: Array<{ id: NavSection; label: string; icon: typeof LayoutDashboard; count?: number }> = [
    { id: 'dashboard', label: t.navDashboard, icon: LayoutDashboard },
    { id: 'chat', label: t.navChat, icon: MessageSquare },
    { id: 'forecast', label: t.navForecast, icon: CloudSun },
    { id: 'map', label: t.navMap, icon: Map },
    { id: 'alerts', label: t.navAlerts, icon: AlertTriangle, count: alertCount > 0 ? alertCount : undefined },
    { id: 'history', label: t.navHistory, icon: BarChart3 },
    { id: 'settings', label: t.navSettings, icon: Settings },
  ];

  return (
    <div className="min-h-screen bg-[#F4F7FB] dark:bg-[#060A14] text-slate-900 dark:text-slate-100 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/55 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Left Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-50 h-screen w-[248px] shrink-0 border-r border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#080D1A] flex flex-col transition-transform duration-200 lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800/90 flex items-center justify-between">
          <button
            onClick={() => setSection('dashboard')}
            className="flex items-center gap-2.5 text-left cursor-pointer"
          >
            <span className="w-8 h-8 rounded-lg bg-sky-500/15 border border-sky-500/35 flex items-center justify-center text-sky-500">
              <CloudSun className="w-4 h-4" />
            </span>
            <span className="text-base font-semibold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
              {t.brand}
            </span>
          </button>
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setSection(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-500/25'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="text-xs font-mono tabular-nums font-semibold text-amber-600 dark:text-amber-400">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Quick saved cities switcher */}
        <div className="p-4 border-t border-slate-200 dark:border-slate-800/90 space-y-2">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {t.savedCities}
          </p>
          <div className="space-y-1 max-h-36 overflow-y-auto">
            {savedCities.slice(0, 5).map((city) => {
              const selected =
                Math.abs(city.latitude - activeLocation.latitude) < 0.05 &&
                Math.abs(city.longitude - activeLocation.longitude) < 0.05;
              return (
                <button
                  key={`${city.latitude}-${city.longitude}`}
                  onClick={() => {
                    setActiveLocation(city);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                    selected
                      ? 'bg-slate-200/70 dark:bg-slate-800 text-slate-900 dark:text-white font-medium'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <span className="truncate">{city.name}</span>
                  <span className="text-[10px] font-mono text-slate-400 shrink-0">{city.countryCode || ''}</span>
                </button>
              );
            })}
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 h-16 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800/90 bg-white/90 dark:bg-[#060A14]/90 backdrop-blur-md flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-1 max-w-xl" ref={searchBoxRef}>
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-4 h-4" />
            </button>

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                value={searchQuery}
                onFocus={() => searchResults.length > 0 && setSearchOpen(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 rounded-xl text-sm border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
              />
              {searchOpen && (searchResults.length > 0 || searchError) && (
                <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1526] shadow-xl overflow-hidden z-50">
                  {searchError && searchResults.length === 0 ? (
                    <p className="px-4 py-3 text-xs text-slate-500">{searchError}</p>
                  ) : (
                    searchResults.map((res) => (
                      <button
                        key={`${res.latitude}-${res.longitude}-${res.name}`}
                        onClick={() => {
                          setActiveLocation(res);
                          setSearchQuery('');
                          setSearchOpen(false);
                        }}
                        className="w-full text-left px-4 py-2.5 hover:bg-sky-500/10 transition-colors border-b last:border-b-0 border-slate-100 dark:border-slate-800/80 cursor-pointer"
                      >
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {res.name}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {[res.admin1, res.country].filter(Boolean).join(', ')} ·{' '}
                          <span className="font-mono">
                            {res.latitude.toFixed(2)}, {res.longitude.toFixed(2)}
                          </span>
                        </p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            <button
              onClick={handleDetectLocation}
              disabled={locating}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1222] text-slate-700 dark:text-slate-200 hover:border-sky-500/50 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              title={t.useLocation}
            >
              <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-pulse text-sky-500' : ''}`} />
              <span className="hidden md:inline">{t.useLocation}</span>
            </button>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setUnit((u) => (u === 'C' ? 'F' : 'C'))}
              className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-500/50 transition-colors cursor-pointer"
              title="Switch temperature unit"
            >
              °{unit}
            </button>
            <button
              onClick={() => setLang((l) => (l === 'en' ? 'ta' : 'en'))}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-500/50 transition-colors cursor-pointer whitespace-nowrap"
              title="Switch English / Tamil"
            >
              {lang === 'en' ? 'தமிழ்' : 'EN'}
            </button>
            <button
              onClick={() => setIsDark((d) => !d)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-sky-500/50 transition-colors cursor-pointer"
              title={isDark ? t.lightMode : t.darkMode}
            >
              {isDark ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => void loadWeatherAndAlerts(activeLocation)}
              disabled={weatherLoading}
              className="p-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors cursor-pointer disabled:opacity-50"
              title={t.refresh}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${weatherLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </header>

        {/* Active View Viewport */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">
          {weatherError && section !== 'chat' && section !== 'settings' && (
            <div className="mb-5 rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-red-600 dark:text-red-300">
              <span>{weatherError}</span>
              <button
                onClick={() => void loadWeatherAndAlerts(activeLocation)}
                className="px-3 py-1 rounded-lg text-xs font-semibold bg-red-500 text-white cursor-pointer"
              >
                {t.retry}
              </button>
            </div>
          )}

          {section === 'chat' ? (
            <ChatView
              activeLocation={activeLocation}
              threads={threads}
              activeThreadId={activeThreadId}
              onSelectThread={setActiveThreadId}
              onNewThread={handleNewThread}
              onDeleteThread={handleDeleteThread}
              onUpdateThread={handleUpdateThread}
              unit={unit}
              lang={lang}
              pendingPrompt={pendingChatPrompt}
              onConsumePendingPrompt={() => setPendingChatPrompt(null)}
            />
          ) : section === 'settings' ? (
            <SettingsView
              activeWeather={weather}
              savedCities={savedCities}
              onSelectCity={(loc) => {
                setActiveLocation(loc);
                setSection('dashboard');
              }}
              onRemoveCity={removeCity}
              unit={unit}
              onUnitChange={setUnit}
              lang={lang}
              onLangChange={setLang}
              isDark={isDark}
              onThemeChange={setIsDark}
              notificationsEnabled={notificationsEnabled}
              onEnableNotifications={() => void enableNotifications()}
            />
          ) : section === 'alerts' ? (
            <AlertsView
              location={activeLocation}
              alertsData={alertsData}
              loading={alertsLoading}
              error={alertsError}
              lang={lang}
              notificationsEnabled={notificationsEnabled}
              onEnableNotifications={() => void enableNotifications()}
              onRefresh={() => void loadWeatherAndAlerts(activeLocation)}
            />
          ) : section === 'history' ? (
            <HistoryView location={activeLocation} unit={unit} lang={lang} isDark={isDark} />
          ) : weatherLoading && !weather ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 h-[270px] rounded-2xl bg-slate-200/70 dark:bg-slate-900/70 animate-pulse" />
                <div className="xl:col-span-5 grid grid-cols-2 gap-3.5">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <div key={i} className="h-[82px] rounded-xl bg-slate-200/70 dark:bg-slate-900/70 animate-pulse" />
                  ))}
                </div>
              </div>
              <div className="h-[140px] rounded-2xl bg-slate-200/70 dark:bg-slate-900/70 animate-pulse" />
            </div>
          ) : weather ? (
            section === 'dashboard' ? (
              <DashboardView
                weather={weather}
                alerts={alertsData?.alerts ?? []}
                unit={unit}
                lang={lang}
                isDark={isDark}
                isSaved={isSaved}
                onToggleSave={toggleSaveCity}
                onNavigate={setSection}
                onAskAboutCurrent={handleAskAboutCurrent}
              />
            ) : section === 'forecast' ? (
              <ForecastView weather={weather} unit={unit} lang={lang} isDark={isDark} />
            ) : (
              <WeatherMapView
                activeWeather={weather}
                savedCities={savedCities}
                unit={unit}
                lang={lang}
                isDark={isDark}
                onSelectLocation={setActiveLocation}
              />
            )
          ) : null}
        </main>
      </div>
    </div>
  );
}
