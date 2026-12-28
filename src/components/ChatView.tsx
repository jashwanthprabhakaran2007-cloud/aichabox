import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Check,
  Copy,
  MessageSquarePlus,
  Mic,
  MicOff,
  Send,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { AppLang, ChatMessage, ChatThread, GeoLocation, TempUnit, WeatherPayload } from '../types';
import { getSuggestedQueries, STRINGS } from '../utils/i18n';
import {
  formatHourLabel,
  formatTemp,
  formatTempValue,
  formatUpdatedTime,
  formatWind,
  getWmoDescription,
} from '../utils/weather';
import { WeatherIcon } from './WeatherIcon';

interface ChatViewProps {
  activeLocation: GeoLocation;
  threads: ChatThread[];
  activeThreadId: string;
  onSelectThread: (id: string) => void;
  onNewThread: () => void;
  onDeleteThread: (id: string) => void;
  onUpdateThread: (id: string, messages: ChatMessage[], title?: string) => void;
  unit: TempUnit;
  lang: AppLang;
  pendingPrompt: string | null;
  onConsumePendingPrompt: () => void;
}

function InlineWeatherCard({ weather, unit, lang }: { weather: WeatherPayload; unit: TempUnit; lang: AppLang }) {
  const today = weather.daily[0];
  const nextFive = weather.hourly.slice(0, 5);
  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#3B82F6] via-[#2563EB] to-[#1D4ED8] text-white p-4 sm:p-5 shadow-lg shadow-blue-900/20 max-w-lg">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <WeatherIcon code={weather.current.weatherCode} isDay={weather.current.isDay} size={46} />
          <div>
            <div className="text-3xl sm:text-4xl font-semibold font-mono tabular-nums leading-none">
              {formatTemp(weather.current.temperature, unit)}
            </div>
            <p className="mt-1 text-xs font-medium text-blue-100">
              {weather.location.name}, {weather.location.country} · {getWmoDescription(weather.current.weatherCode, lang)}
            </p>
          </div>
        </div>
        {today && (
          <div className="text-right text-xs font-mono tabular-nums text-blue-100 shrink-0">
            <p>
              H:{formatTempValue(today.tempMax, unit)} L:{formatTempValue(today.tempMin, unit)}
            </p>
            <p className="mt-1">
              {formatWind(weather.current.windSpeed, unit)} · {Math.round(weather.current.humidity)}%
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 pt-3 border-t border-white/20 grid grid-cols-5 gap-2 text-center">
        {nextFive.map((h, i) => (
          <div key={h.time} className="space-y-1">
            <p className="text-[11px] font-mono text-blue-100">
              {i === 0 ? 'Now' : formatHourLabel(h.time).replace(' ', '')}
            </p>
            <div className="flex justify-center">
              <WeatherIcon code={h.weatherCode} isDay={h.isDay} size={24} />
            </div>
            <p className="text-xs font-mono tabular-nums font-semibold">
              {formatTempValue(h.temperature, unit)}
            </p>
          </div>
        ))}
      </div>

      <p className="mt-3 text-[10px] font-mono text-blue-100/80">
        {STRINGS[lang].forecastLabel} · {weather.source} · {formatUpdatedTime(weather.fetchedAt)}
      </p>
    </div>
  );
}

export function ChatView({
  activeLocation,
  threads,
  activeThreadId,
  onSelectThread,
  onNewThread,
  onDeleteThread,
  onUpdateThread,
  unit,
  lang,
  pendingPrompt,
  onConsumePendingPrompt,
}: ChatViewProps) {
  const t = STRINGS[lang];
  const activeThread = threads.find((th) => th.id === activeThreadId) ?? threads[0];
  const messages = activeThread?.messages ?? [];

  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, sending]);

  useEffect(() => {
    if (pendingPrompt) {
      onConsumePendingPrompt();
      void sendMessage(pendingPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPrompt]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  const sendMessage = async (rawText?: string) => {
    const text = (rawText ?? input).trim();
    if (!text || sending || !activeThread) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
      timestamp: new Date().toISOString(),
    };

    const nextMessages = [...messages, userMsg];
    const nextTitle =
      messages.length === 0 ? text.slice(0, 36) + (text.length > 36 ? '...' : '') : undefined;
    onUpdateThread(activeThread.id, nextMessages, nextTitle);
    setInput('');
    setSending(true);
    setVoiceError(null);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          history: nextMessages.slice(-8).map((m) => ({ role: m.role, text: m.text })),
          activeLocation,
          language: lang,
          unit,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      const aiMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: data.reply,
        timestamp: data.fetchedAt || new Date().toISOString(),
        weatherCards: data.weatherCards ?? [],
        alerts: data.alerts ?? [],
        model: data.model,
        dataSource: data.dataSource,
      };
      onUpdateThread(activeThread.id, [...nextMessages, aiMsg]);
    } catch (err) {
      const errMsg: ChatMessage = {
        id: `e-${Date.now()}`,
        role: 'assistant',
        text: err instanceof Error ? err.message : 'Unable to reach SKYCAST AI right now.',
        timestamp: new Date().toISOString(),
        error: true,
      };
      onUpdateThread(activeThread.id, [...nextMessages, errMsg]);
    } finally {
      setSending(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleSpeak = (id: string, text: string) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const cleaned = text.replace(/[#*`_~]/g, '');
    const utter = new SpeechSynthesisUtterance(cleaned);
    utter.lang = lang === 'ta' ? 'ta-IN' : 'en-US';
    utter.onend = () => setSpeakingId(null);
    utter.onerror = () => setSpeakingId(null);
    setSpeakingId(id);
    window.speechSynthesis.speak(utter);
  };

  const toggleVoiceInput = () => {
    setVoiceError(null);
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceError('Voice recognition is not supported in this browser.');
      return;
    }
    const rec = new SpeechRec();
    rec.lang = lang === 'ta' ? 'ta-IN' : 'en-US';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
      setListening(false);
    };
    rec.onerror = () => {
      setVoiceError('Could not capture voice input. Check microphone permissions.');
      setListening(false);
    };
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const suggested = getSuggestedQueries(activeLocation.name, lang);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 h-[calc(100vh-148px)] min-h-[560px]">
      {/* Main Chat Column */}
      <div className="lg:col-span-8 xl:col-span-9 flex flex-col rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] overflow-hidden">
        {/* Chat Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
              {activeThread?.title || 'SKYCAST AI Assistant'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate">
              Context: {activeLocation.name}, {activeLocation.country} · Live Open-Meteo tool calling
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onNewThread}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.newChat}</span>
            </button>
            <button
              onClick={() => activeThread && onUpdateThread(activeThread.id, [], 'New Conversation')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 hover:text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.clearChat}</span>
            </button>
          </div>
        </div>

        {/* Message List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center px-4 py-8">
              <div className="mb-4">
                <WeatherIcon code={2} isDay={1} size={56} />
              </div>
              <h3 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                Ask SKYCAST AI about weather anywhere
              </h3>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400 max-w-md">
                Every forecast number is fetched live from Open-Meteo and NOAA/GDACS. Ask about rain, wind, outdoor plans, city comparisons, or storm alerts.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-2 max-w-2xl">
                {suggested.slice(0, 6).map((q) => (
                  <button
                    key={q}
                    onClick={() => void sendMessage(q)}
                    className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 hover:border-sky-500/60 hover:text-sky-600 dark:hover:text-sky-300 transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'} gap-2`}
              >
                {msg.role === 'user' ? (
                  <div className="max-w-[82%] rounded-2xl rounded-tr-sm bg-sky-500 text-slate-950 px-4 py-2.5 text-sm font-medium leading-relaxed">
                    {msg.text}
                  </div>
                ) : (
                  <div className="max-w-[92%] space-y-3">
                    {msg.weatherCards && msg.weatherCards.length > 0 && (
                      <div className="space-y-3">
                        {msg.weatherCards.map((wc) => (
                          <InlineWeatherCard
                            key={`${wc.location.latitude}-${wc.location.longitude}`}
                            weather={wc}
                            unit={unit}
                            lang={lang}
                          />
                        ))}
                      </div>
                    )}

                    <div
                      className={`rounded-2xl rounded-tl-sm px-4 py-3 text-sm leading-relaxed border ${
                        msg.error
                          ? 'border-red-500/40 bg-red-500/10 text-red-700 dark:text-red-300'
                          : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {!msg.error && (
                        <p className="text-[11px] font-mono text-sky-600 dark:text-sky-400 mb-2">
                          {t.aiExplanationLabel} · {msg.model || 'SKYCAST AI'}
                        </p>
                      )}
                      <div className="prose prose-sm dark:prose-invert max-w-none prose-p:my-1.5 prose-ul:my-1.5 prose-li:my-0.5 prose-headings:text-sm prose-headings:my-2">
                        <ReactMarkdown>{msg.text}</ReactMarkdown>
                      </div>

                      <div className="mt-3 pt-2 border-t border-slate-200/70 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{formatUpdatedTime(msg.timestamp)}</span>
                        {!msg.error && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleCopy(msg.id, msg.text)}
                              className="inline-flex items-center gap-1 hover:text-sky-500 transition-colors cursor-pointer"
                            >
                              {copiedId === msg.id ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copiedId === msg.id ? t.copied : t.copyAnswer}</span>
                            </button>
                            <button
                              onClick={() => handleSpeak(msg.id, msg.text)}
                              className="inline-flex items-center gap-1 hover:text-sky-500 transition-colors cursor-pointer"
                            >
                              {speakingId === msg.id ? <VolumeX className="w-3.5 h-3.5 text-sky-500" /> : <Volume2 className="w-3.5 h-3.5" />}
                              <span>{speakingId === msg.id ? t.stopSpeaking : t.speak}</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}

          {sending && (
            <div className="flex items-start gap-2">
              <div className="rounded-2xl rounded-tl-sm border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 px-4 py-3 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce" />
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:0.15s]" />
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500 animate-bounce [animation-delay:0.3s]" />
                </span>
                <span>Fetching live weather &amp; analyzing...</span>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-[#090F1D]"
        >
          {voiceError && <p className="text-xs text-red-500 mb-2 px-1">{voiceError}</p>}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleVoiceInput}
              className={`p-2.5 rounded-xl border transition-colors shrink-0 cursor-pointer ${
                listening
                  ? 'border-red-500/50 bg-red-500/15 text-red-500'
                  : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
              }`}
              title={t.voiceInput}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.askAiPlaceholder}
              className="flex-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1526] px-4 py-2.5 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500/50"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold text-sm transition-colors disabled:opacity-45 shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">{t.send}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Right Rail: Query Library & Chat History */}
      <aside className="hidden lg:flex lg:col-span-4 xl:col-span-3 flex-col gap-4 min-h-0">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-4 flex-1 overflow-y-auto">
          <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-3">
            {t.queryLibrary}
          </h3>
          <div className="space-y-1.5">
            {suggested.map((q) => (
              <button
                key={q}
                onClick={() => void sendMessage(q)}
                className="w-full text-left px-3 py-2 rounded-lg text-xs text-slate-700 dark:text-slate-200 hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300 border border-transparent hover:border-sky-500/20 transition-colors cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1222] p-4 max-h-[240px] overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t.chatHistory}
            </h3>
            <span className="text-[11px] font-mono text-slate-400">{threads.length}</span>
          </div>
          <div className="space-y-1">
            {threads.map((th) => (
              <div
                key={th.id}
                className={`group flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors ${
                  th.id === activeThread?.id
                    ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 font-medium'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                }`}
              >
                <button
                  onClick={() => onSelectThread(th.id)}
                  className="flex-1 text-left truncate cursor-pointer"
                >
                  {th.title}
                </button>
                {threads.length > 1 && (
                  <button
                    onClick={() => onDeleteThread(th.id)}
                    className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-500 cursor-pointer"
                    title="Delete thread"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      </aside>
    </div>
  );
}
