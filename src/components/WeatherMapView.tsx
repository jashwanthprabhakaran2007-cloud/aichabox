import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Layers, Pause, Play, Search, Wind } from 'lucide-react';
import type { AppLang, GeoLocation, RadarManifest, TempUnit, WeatherPayload } from '../types';
import { compassDirection, formatTemp, formatWind, getWmoDescription } from '../utils/weather';

interface WeatherMapViewProps {
  activeWeather: WeatherPayload;
  savedCities: GeoLocation[];
  unit: TempUnit;
  lang: AppLang;
  isDark: boolean;
  onSelectLocation: (loc: GeoLocation) => void;
}

export function WeatherMapView({
  activeWeather,
  savedCities,
  unit,
  lang,
  isDark,
  onSelectLocation,
}: WeatherMapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const baseLayerRef = useRef<L.TileLayer | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);

  const [radar, setRadar] = useState<RadarManifest | null>(null);
  const [radarError, setRadarError] = useState<string | null>(null);
  const [frameIdx, setFrameIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [showRadar, setShowRadar] = useState(true);
  const [markerMode, setMarkerMode] = useState<'temp' | 'wind'>('temp');
  const [cityWeatherList, setCityWeatherList] = useState<WeatherPayload[]>([]);
  const [searchText, setSearchText] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);
  const [clickedWeather, setClickedWeather] = useState<WeatherPayload | null>(null);

  const frames = radar ? [...radar.past, ...radar.nowcast] : [];

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const map = L.map(mapContainerRef.current, {
      center: [activeWeather.location.latitude, activeWeather.location.longitude],
      zoom: 6,
      zoomControl: true,
    });
    markersLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    map.on('click', async (ev: L.LeafletMouseEvent) => {
      try {
        const revRes = await fetch(`/api/reverse-geocode?lat=${ev.latlng.lat}&lon=${ev.latlng.lng}`);
        const revData = await revRes.json();
        const loc: GeoLocation = revData.location ?? {
          name: `${ev.latlng.lat.toFixed(2)}°, ${ev.latlng.lng.toFixed(2)}°`,
          country: 'Selected Point',
          latitude: ev.latlng.lat,
          longitude: ev.latlng.lng,
          timezone: 'auto',
        };
        const wRes = await fetch(
          `/api/weather?lat=${ev.latlng.lat}&lon=${ev.latlng.lng}&name=${encodeURIComponent(loc.name)}&country=${encodeURIComponent(loc.country)}`
        );
        if (!wRes.ok) return;
        const w = (await wRes.json()) as WeatherPayload;
        setClickedWeather(w);
        L.popup()
          .setLatLng(ev.latlng)
          .setContent(
            `<div style="padding:12px 14px;min-width:190px;font-family:inherit">
              <div style="font-weight:600;font-size:14px">${w.location.name}</div>
              <div style="font-size:11px;opacity:0.7;margin-bottom:6px">${w.location.country}</div>
              <div style="font-size:22px;font-weight:700;font-family:'IBM Plex Mono',monospace">${formatTemp(w.current.temperature, unit, 1)}</div>
              <div style="font-size:12px;margin-top:2px">${getWmoDescription(w.current.weatherCode, lang)}</div>
              <div style="font-size:11px;opacity:0.8;margin-top:6px;font-family:'IBM Plex Mono',monospace">
                Humidity ${Math.round(w.current.humidity)}% · Wind ${formatWind(w.current.windSpeed, unit)}
              </div>
            </div>`
          )
          .openOn(map);
      } catch {
        // Ignore transient map click error
      }
    });

    return () => {
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recenter when active location changes
  useEffect(() => {
    mapRef.current?.setView([activeWeather.location.latitude, activeWeather.location.longitude], 6, {
      animate: true,
    });
  }, [activeWeather.location.latitude, activeWeather.location.longitude]);

  // Base tile layer synced with Dark/Light mode
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (baseLayerRef.current) {
      map.removeLayer(baseLayerRef.current);
    }
    const url = isDark
      ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
      : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    baseLayerRef.current = L.tileLayer(url, {
      attribution: isDark ? '&copy; OpenStreetMap &copy; CARTO' : '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);
    baseLayerRef.current.bringToBack();
  }, [isDark]);

  // Fetch RainViewer live radar frames
  useEffect(() => {
    let cancelled = false;
    fetch('/api/radar')
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        if (data.error) throw new Error(data.error);
        setRadar(data);
        const allLen = (data.past?.length ?? 0) + (data.nowcast?.length ?? 0);
        if (allLen > 0) setFrameIdx(Math.max(0, (data.past?.length ?? 1) - 1));
      })
      .catch((err) => {
        if (!cancelled) setRadarError(err instanceof Error ? err.message : 'Radar feed unavailable.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Update RainViewer radar tile overlay
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (radarLayerRef.current) {
      map.removeLayer(radarLayerRef.current);
      radarLayerRef.current = null;
    }
    if (!showRadar || !radar || frames.length === 0) return;
    const frame = frames[frameIdx] ?? frames[frames.length - 1];
    if (!frame) return;
    const tileUrl = `${radar.host}${frame.path}/256/{z}/{x}/{y}/2/1_1.png`;
    radarLayerRef.current = L.tileLayer(tileUrl, {
      opacity: 0.62,
      zIndex: 400,
      attribution: 'Radar: RainViewer',
    }).addTo(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showRadar, radar, frameIdx]);

  // Radar playback loop
  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const timer = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, 650);
    return () => clearInterval(timer);
  }, [playing, frames.length]);

  // Load live weather for saved cities for map markers
  useEffect(() => {
    let cancelled = false;
    async function loadCities() {
      const list = savedCities.slice(0, 8);
      const fetched = await Promise.all(
        list.map(async (city) => {
          try {
            const res = await fetch(
              `/api/weather?lat=${city.latitude}&lon=${city.longitude}&name=${encodeURIComponent(city.name)}&country=${encodeURIComponent(city.country)}`
            );
            if (!res.ok) return null;
            return (await res.json()) as WeatherPayload;
          } catch {
            return null;
          }
        })
      );
      if (!cancelled) {
        setCityWeatherList(fetched.filter((x): x is WeatherPayload => x !== null));
      }
    }
    loadCities();
    return () => {
      cancelled = true;
    };
  }, [savedCities]);

  // Render live temperature / wind markers
  useEffect(() => {
    const group = markersLayerRef.current;
    if (!group) return;
    group.clearLayers();

    const combined = [...cityWeatherList];
    if (
      !combined.some(
        (w) =>
          Math.abs(w.location.latitude - activeWeather.location.latitude) < 0.05 &&
          Math.abs(w.location.longitude - activeWeather.location.longitude) < 0.05
      )
    ) {
      combined.push(activeWeather);
    }

    for (const w of combined) {
      const isActive =
        Math.abs(w.location.latitude - activeWeather.location.latitude) < 0.05 &&
        Math.abs(w.location.longitude - activeWeather.location.longitude) < 0.05;
      const badgeText =
        markerMode === 'temp'
          ? formatTemp(w.current.temperature, unit)
          : `${formatWind(w.current.windSpeed, unit)} ${compassDirection(w.current.windDirection)}`;

      const icon = L.divIcon({
        className: 'skycast-map-marker',
        html: `<div style="
          display:inline-flex;align-items:center;gap:6px;white-space:nowrap;
          padding:5px 10px;border-radius:9999px;font-family:'IBM Plex Mono',monospace;
          font-size:11px;font-weight:600;
          background:${isActive ? '#0EA5E9' : isDark ? '#0F172A' : '#FFFFFF'};
          color:${isActive ? '#020617' : isDark ? '#F8FAFC' : '#0F172A'};
          border:1px solid ${isActive ? '#38BDF8' : 'rgba(148,163,184,0.35)'};
          box-shadow:0 6px 16px rgba(0,0,0,0.32);
        ">
          <span>${w.location.name}</span>
          <span style="opacity:0.85">${badgeText}</span>
        </div>`,
        iconAnchor: [48, 16],
      });

      const marker = L.marker([w.location.latitude, w.location.longitude], { icon });
      marker.bindPopup(
        `<div style="padding:12px 14px;min-width:190px;font-family:inherit">
          <div style="font-weight:600;font-size:14px">${w.location.name}</div>
          <div style="font-size:11px;opacity:0.7;margin-bottom:6px">${w.location.country}</div>
          <div style="font-size:22px;font-weight:700;font-family:'IBM Plex Mono',monospace">${formatTemp(w.current.temperature, unit, 1)}</div>
          <div style="font-size:12px;margin-top:2px">${getWmoDescription(w.current.weatherCode, lang)}</div>
          <div style="font-size:11px;opacity:0.8;margin-top:6px;font-family:'IBM Plex Mono',monospace">
            Wind ${formatWind(w.current.windSpeed, unit)} ${compassDirection(w.current.windDirection)}<br/>
            Humidity ${Math.round(w.current.humidity)}% · ${Math.round(w.current.pressure)} hPa
          </div>
        </div>`
      );
      marker.addTo(group);
    }
  }, [activeWeather, cityWeatherList, markerMode, unit, lang, isDark]);

  const handleMapSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchText.trim()) return;
    setSearchError(null);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(searchText.trim())}`);
      const data = await res.json();
      if (!res.ok || !data.results?.length) {
        setSearchError(`No location found for "${searchText.trim()}".`);
        return;
      }
      const loc = data.results[0] as GeoLocation;
      onSelectLocation(loc);
      setSearchText('');
    } catch {
      setSearchError('Search failed. Please retry.');
    }
  };

  const activeFrame = frames[frameIdx];

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
            Weather Maps &amp; Live Radar
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Click anywhere on the map to inspect real-time Open-Meteo conditions. Precipitation tiles via RainViewer.
          </p>
        </div>

        <form onSubmit={handleMapSearch} className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Jump to location..."
              className="pl-8 pr-3 py-2 rounded-lg text-xs border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0B1222] text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500/40"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 rounded-lg text-xs font-medium bg-sky-500 hover:bg-sky-400 text-slate-950 cursor-pointer"
          >
            Locate
          </button>
        </form>
      </div>

      {searchError && <p className="text-xs text-red-500">{searchError}</p>}
      {radarError && <p className="text-xs text-amber-500">Radar notice: {radarError}</p>}

      {/* Layer controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222]">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShowRadar((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
              showRadar
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Precipitation Radar</span>
          </button>

          <div className="flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800/80">
            <button
              onClick={() => setMarkerMode('temp')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                markerMode === 'temp'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Temperature
            </button>
            <button
              onClick={() => setMarkerMode('wind')}
              className={`inline-flex items-center gap-1 px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                markerMode === 'wind'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Wind className="w-3 h-3" /> Wind
            </button>
          </div>
        </div>

        {/* Radar timeline scrubber */}
        {frames.length > 0 && showRadar && (
          <div className="flex items-center gap-3 flex-1 min-w-[220px] max-w-md justify-end">
            <button
              onClick={() => setPlaying((p) => !p)}
              className="p-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 transition-colors cursor-pointer shrink-0"
              title={playing ? 'Pause radar' : 'Play radar'}
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            </button>
            <input
              type="range"
              min={0}
              max={frames.length - 1}
              value={frameIdx}
              onChange={(e) => {
                setPlaying(false);
                setFrameIdx(Number(e.target.value));
              }}
              className="flex-1 accent-sky-500"
            />
            <span className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300 w-16 text-right shrink-0">
              {activeFrame
                ? new Date(activeFrame.time * 1000).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '--:--'}
            </span>
          </div>
        )}
      </div>

      {/* Map Viewport */}
      <div className="rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 h-[520px] relative">
        <div ref={mapContainerRef} className="w-full h-full" />
      </div>

      {clickedWeather && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="font-mono text-slate-700 dark:text-slate-200">
            Last inspected: <strong>{clickedWeather.location.name}</strong> ({formatTemp(clickedWeather.current.temperature, unit, 1)},{' '}
            {getWmoDescription(clickedWeather.current.weatherCode, lang)})
          </div>
          <button
            onClick={() => onSelectLocation(clickedWeather.location)}
            className="text-sky-600 dark:text-sky-400 font-semibold hover:underline cursor-pointer"
          >
            Set as Active City →
          </button>
        </div>
      )}
    </div>
  );
}
