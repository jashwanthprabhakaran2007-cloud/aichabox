import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  fetchAlerts,
  fetchHistory,
  fetchRainViewerRadar,
  fetchWeather,
  geocodeLocation,
  reverseGeocode,
} from './server/weatherService.ts';
import { runWeatherChat } from './server/geminiService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Worldwide geocoding (cities, towns, villages)
app.get('/api/geocode', async (req, res) => {
  try {
    const q = String(req.query.q ?? '').trim();
    if (!q) {
      return res.status(400).json({ error: 'Query parameter "q" is required.' });
    }
    const results = await geocodeLocation(q);
    res.json({ results });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Geocoding lookup failed.',
    });
  }
});

// Reverse geocoding from coordinates
app.get('/api/reverse-geocode', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ error: 'Valid numeric lat and lon are required.' });
    }
    const location = await reverseGeocode(lat, lon);
    res.json({ location });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Reverse geocoding failed.',
    });
  }
});

// Live weather + 48h hourly + 14d daily + yesterday comparison
app.get('/api/weather', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -90 || lat > 90 || lon < -180 || lon > 180) {
      return res.status(400).json({ error: 'Valid latitude (-90..90) and longitude (-180..180) are required.' });
    }
    const weather = await fetchWeather(lat, lon, {
      name: req.query.name ? String(req.query.name) : undefined,
      admin1: req.query.admin1 ? String(req.query.admin1) : undefined,
      country: req.query.country ? String(req.query.country) : undefined,
      countryCode: req.query.countryCode ? String(req.query.countryCode) : undefined,
      timezone: req.query.timezone ? String(req.query.timezone) : undefined,
    });
    res.json(weather);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to retrieve live weather data.',
    });
  }
});

// Alerts: Official NOAA/NWS + GDACS global cyclone/flood + automated Open-Meteo thresholds
app.get('/api/alerts', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ error: 'Valid lat and lon are required.' });
    }
    let weather;
    try {
      weather = await fetchWeather(lat, lon, {
        name: req.query.name ? String(req.query.name) : undefined,
        country: req.query.country ? String(req.query.country) : undefined,
      });
    } catch {
      weather = undefined;
    }
    const result = await fetchAlerts(lat, lon, weather);
    res.json(result);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to retrieve weather alerts.',
    });
  }
});

// Historical archive & statistical ML baseline evaluation
app.get('/api/history', async (req, res) => {
  try {
    const lat = Number(req.query.lat);
    const lon = Number(req.query.lon);
    const days = Number(req.query.days ?? 90);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      return res.status(400).json({ error: 'Valid lat and lon are required.' });
    }
    const payload = await fetchHistory(lat, lon, Number.isFinite(days) ? days : 90, {
      name: req.query.name ? String(req.query.name) : undefined,
      country: req.query.country ? String(req.query.country) : undefined,
    });
    res.json(payload);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to retrieve historical weather data.',
    });
  }
});

// RainViewer precipitation radar frame manifest
app.get('/api/radar', async (_req, res) => {
  try {
    const data = await fetchRainViewerRadar();
    res.json(data);
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Failed to load radar frames.',
    });
  }
});

// Gemini AI weather chatbot
app.post('/api/chat', async (req, res) => {
  try {
    const { message, history, activeLocation, language, unit } = req.body ?? {};
    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message text is required.' });
    }
    const result = await runWeatherChat({
      message: message.trim().slice(0, 1500),
      history: Array.isArray(history) ? history : [],
      activeLocation,
      language: language === 'ta' ? 'ta' : 'en',
      unit: unit === 'F' ? 'F' : 'C',
    });
    res.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI assistant error.';
    const status = msg.includes('GEMINI_API_KEY') ? 500 : 502;
    res.status(status).json({ error: msg });
  }
});

// Dev vs production static serving
const isProd = process.env.NODE_ENV === 'production';

async function start() {
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(`SKYCAST AI server running on http://localhost:${port}`);
  });
}

start();
