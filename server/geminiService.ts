import { GoogleGenAI } from '@google/genai';
import {
  describeWmoCode,
  fetchAlerts,
  fetchWeather,
  geocodeLocation,
  type AlertItem,
  type GeoLocation,
  type WeatherPayload,
} from './weatherService.ts';

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Set it in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function summarizeWeatherForAI(w: WeatherPayload): string {
  const next12 = w.hourly.slice(0, 12).map((h) => ({
    time: h.time,
    tempC: h.temperature,
    feelsC: h.feelsLike,
    humidity: h.humidity,
    rainProbPct: h.precipProbability,
    precipMm: h.precipitation,
    windKmh: h.windSpeed,
    uv: h.uvIndex,
    condition: describeWmoCode(h.weatherCode),
  }));
  const days = w.daily.slice(0, 10).map((d) => ({
    date: d.date,
    highC: d.tempMax,
    lowC: d.tempMin,
    rainProbMaxPct: d.precipProbabilityMax,
    precipSumMm: d.precipitationSum,
    windMaxKmh: d.windSpeedMax,
    gustsMaxKmh: d.windGustsMax,
    humidityMean: d.humidityMean,
    uvMax: d.uvIndexMax,
    sunrise: d.sunrise,
    sunset: d.sunset,
    condition: describeWmoCode(d.weatherCode),
  }));
  return JSON.stringify({
    location: `${w.location.name}${w.location.admin1 ? ', ' + w.location.admin1 : ''}, ${w.location.country}`,
    coordinates: `${w.location.latitude.toFixed(2)}, ${w.location.longitude.toFixed(2)}`,
    timezone: w.location.timezone,
    fetchedAtUtc: w.fetchedAt,
    source: w.source,
    current: {
      tempC: w.current.temperature,
      feelsLikeC: w.current.feelsLike,
      humidityPct: w.current.humidity,
      pressureHpa: w.current.pressure,
      windSpeedKmh: w.current.windSpeed,
      windDirectionDeg: w.current.windDirection,
      windGustsKmh: w.current.windGusts,
      cloudCoverPct: w.current.cloudCover,
      precipMm: w.current.precipitation,
      precipProbPct: w.current.precipProbability,
      uvIndex: w.current.uvIndex,
      visibilityM: w.current.visibility,
      condition: describeWmoCode(w.current.weatherCode),
    },
    yesterday: w.yesterday
      ? {
          date: w.yesterday.date,
          highC: w.yesterday.tempMax,
          lowC: w.yesterday.tempMin,
          precipSumMm: w.yesterday.precipitationSum,
          windMaxKmh: w.yesterday.windSpeedMax,
          humidityMean: w.yesterday.humidityMean,
          condition: describeWmoCode(w.yesterday.weatherCode),
        }
      : null,
    next12Hours: next12,
    forecastDays: days,
  });
}

export interface ChatRequestPayload {
  message: string;
  history?: Array<{ role: 'user' | 'assistant'; text: string }>;
  activeLocation?: GeoLocation;
  language?: 'en' | 'ta';
  unit?: 'C' | 'F';
}

export interface ChatResponsePayload {
  reply: string;
  weatherCards: WeatherPayload[];
  alerts: AlertItem[];
  fetchedAt: string;
  model: string;
  dataSource: string;
}

const WEATHER_TOOLS = [
  {
    type: 'function' as const,
    name: 'get_live_weather',
    description:
      'Fetch live real-time weather, yesterday comparison, hourly 48-hour forecast, and 14-day daily forecast from Open-Meteo for any city, town, or village worldwide.',
    parameters: {
      type: 'object',
      properties: {
        location: {
          type: 'string',
          description: 'City, town, or village name, optionally with country (e.g. "Chennai, India", "London", "San Francisco").',
        },
      },
      required: ['location'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_weather_alerts',
    description:
      'Check active official severe weather alerts (NOAA/NWS, GDACS tropical cyclones/floods) and automated Open-Meteo forecast thresholds for a location.',
    parameters: {
      type: 'object',
      properties: {
        location: {
          type: 'string',
          description: 'City, town, or village name to inspect for weather warnings and cyclone/flood alerts.',
        },
      },
      required: ['location'],
    },
  },
];

export async function runWeatherChat(payload: ChatRequestPayload): Promise<ChatResponsePayload> {
  const ai = getClient();
  const lang = payload.language === 'ta' ? 'Tamil (தமிழ்)' : 'English';
  const unitLabel = payload.unit === 'F' ? 'Fahrenheit (°F)' : 'Celsius (°C)';

  const weatherCards: WeatherPayload[] = [];
  const collectedAlerts: AlertItem[] = [];

  let activeContext = '';
  if (payload.activeLocation) {
    try {
      const liveActive = await fetchWeather(
        payload.activeLocation.latitude,
        payload.activeLocation.longitude,
        payload.activeLocation
      );
      activeContext = `\nCurrently selected dashboard location live snapshot:\n${summarizeWeatherForAI(liveActive)}`;
    } catch {
      activeContext = `\nCurrently selected location: ${payload.activeLocation.name}, ${payload.activeLocation.country}. (Snapshot fetch failed — use get_live_weather tool if needed.)`;
    }
  }

  const systemInstruction = `You are SKYCAST AI, a precise, calm, scientifically responsible meteorological assistant.

STRICT RULES:
1. Respond in ${lang}. Format temperatures primarily in ${unitLabel} (you may include the other unit briefly if helpful).
2. Always use the get_live_weather tool whenever the user asks about a specific city, town, village, or wants to compare cities—never guess live weather numbers.
3. Use get_weather_alerts whenever the user asks about cyclones, storms, heavy rain warnings, heatwaves, cold waves, floods, or safety alerts.
4. NEVER fabricate live weather figures. If data isn't available, state that clearly.
5. NEVER present an AI explanation or simple statistical baseline as an official meteorological warning. For cyclones or severe storms, remind users to verify official bulletins from national meteorological services (such as IMD, NWS, JMA, or Met Office).
6. Clearly structure your answer with concise Markdown: direct answer first, key metrics, and brief practical guidance (e.g. outdoor suitability, umbrella/hydration advice). Keep paragraphs tight and readable.
7. Clearly separate forecast figures from AI interpretation when giving recommendations (e.g., outdoor activity suitability).
${activeContext}`;

  const historySnippet = (payload.history ?? [])
    .slice(-8)
    .map((m) => `${m.role === 'user' ? 'User' : 'SKYCAST AI'}: ${m.text}`)
    .join('\n\n');

  const initialText = historySnippet
    ? `Recent conversation:\n${historySnippet}\n\nCurrent user question: ${payload.message}`
    : payload.message;

  const conversationSteps: any[] = [
    { type: 'user_input', content: [{ type: 'text', text: initialText }] },
  ];

  let lastInteraction = await ai.interactions.create({
    model: 'gemini-helium',
    input: conversationSteps,
    system_instruction: systemInstruction,
    tools: WEATHER_TOOLS,
    store: false,
  });

  // Up to 3 tool-call rounds (stateless store: false replay)
  for (let round = 0; round < 3; round++) {
    const fnCalls = (lastInteraction.steps ?? []).filter(
      (step): step is Extract<typeof step, { type: 'function_call' }> =>
        step.type === 'function_call'
    );
    if (fnCalls.length === 0) break;

    const resultSteps = await Promise.all(
      fnCalls.map(async (call) => {
        try {
          const args = (call.arguments ?? {}) as { location?: string };
          const locName = String(args.location || payload.activeLocation?.name || '').trim();
          const matches = await geocodeLocation(locName);
          if (matches.length === 0) {
            return {
              type: 'function_result' as const,
              call_id: call.id,
              name: call.name,
              result: JSON.stringify({ error: `No matching location found for "${locName}".` }),
            };
          }
          const target = matches[0];
          const live = await fetchWeather(target.latitude, target.longitude, target);

          if (call.name === 'get_live_weather') {
            if (!weatherCards.some((c) => c.location.name === live.location.name && c.location.country === live.location.country)) {
              weatherCards.push(live);
            }
            return {
              type: 'function_result' as const,
              call_id: call.id,
              name: call.name,
              result: summarizeWeatherForAI(live),
            };
          }

          if (call.name === 'get_weather_alerts') {
            const alertRes = await fetchAlerts(target.latitude, target.longitude, live);
            collectedAlerts.push(...alertRes.alerts);
            return {
              type: 'function_result' as const,
              call_id: call.id,
              name: call.name,
              result: JSON.stringify({
                location: `${target.name}, ${target.country}`,
                checkedSources: alertRes.checkedSources,
                checkedAtUtc: alertRes.checkedAt,
                alertCount: alertRes.alerts.length,
                alerts: alertRes.alerts,
              }),
            };
          }

          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({ error: `Unknown tool: ${call.name}` }),
          };
        } catch (err) {
          return {
            type: 'function_result' as const,
            call_id: call.id,
            name: call.name,
            result: JSON.stringify({
              error: err instanceof Error ? err.message : 'Weather lookup failed',
            }),
          };
        }
      })
    );

    conversationSteps.push(...(lastInteraction.steps ?? []), ...resultSteps);
    lastInteraction = await ai.interactions.create({
      model: 'gemini-helium',
      input: conversationSteps,
      system_instruction: systemInstruction,
      tools: WEATHER_TOOLS,
      store: false,
    });
  }

  // If the user asked about the active location and no tool card was appended, attach the live active weather card only if the query clearly asks for current/forecast data
  const reply = lastInteraction.output_text?.trim() || 'Unable to generate a response right now. Please try rephrasing your question.';

  return {
    reply,
    weatherCards,
    alerts: collectedAlerts,
    fetchedAt: new Date().toISOString(),
    model: 'Gemini Helium',
    dataSource: 'Open-Meteo Live API · NOAA/GDACS Alerts',
  };
}
