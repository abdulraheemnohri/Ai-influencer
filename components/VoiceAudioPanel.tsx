'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Square,
  Volume2,
  Music,
  FileAudio,
  Loader2,
  Radio,
} from 'lucide-react';
import type { SocialPlatform } from '@/lib/studio-types';

interface VoiceAudioPanelProps {
  platform: SocialPlatform;
  adminToken: string;
}

const PRESET_VOICES = ['Zephyr', 'Puck', 'Kore', 'Fenrir', 'Charon'] as const;

function pcmFloat32ToBase64(float32: Float32Array): string {
  const int16 = new Int16Array(float32.length);
  for (let i = 0; i < float32.length; i++) {
    const s = Math.max(-1, Math.min(1, float32[i]));
    int16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  const bytes = new Uint8Array(int16.buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64PcmToFloat32(base64: string): Float32Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const buffer = new ArrayBuffer(int16.length * 4);
  const float32 = new Float32Array(buffer);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

function fileToBase64(file: File): Promise<{ data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve({
        data: commaIdx >= 0 ? result.slice(commaIdx + 1) : result,
        mimeType: file.type || 'audio/mpeg',
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function VoiceAudioPanel({ platform, adminToken }: VoiceAudioPanelProps) {
  // Live Voice & Live Transcription WebSocket State
  const [liveMode, setLiveMode] = useState<'voice' | 'transcribe'>('voice');
  const [liveVoice, setLiveVoice] = useState<string>('Zephyr');
  const [liveThinking, setLiveThinking] = useState<string>('MINIMAL');
  const [liveConnected, setLiveConnected] = useState(false);
  const [liveTranscripts, setLiveTranscripts] = useState<
    Array<{ who: string; text: string }>
  >([]);
  const [interimText, setInterimText] = useState('');
  const [liveError, setLiveError] = useState<string | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const inputCtxRef = useRef<AudioContext | null>(null);
  const outputCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  // TTS Studio State
  const [ttsMode, setTtsMode] = useState<'single' | 'dialogue'>('single');
  const [ttsScript, setTtsScript] = useState(
    'Stop scrolling for three seconds—here is the exact creator microphone setup that doubled my short-form retention.'
  );
  const [ttsStyle, setTtsStyle] = useState(
    'Confident, warm, energetic social media creator'
  );
  const [ttsVoice, setTtsVoice] = useState('Kore');
  const [speakerA, setSpeakerA] = useState({
    name: 'Alex',
    voice: 'Puck',
    style: 'Enthusiastic podcast host',
    text: 'Welcome back! <breath> Today we are breaking down Q1 creator brand rates.',
  });
  const [speakerB, setSpeakerB] = useState({
    name: 'Maya',
    voice: 'Kore',
    style: 'Sharp talent strategist',
    text: 'Right, |yeah| usage rights alone can add 35 percent to a deal.',
  });
  const [ttsAudioUrl, setTtsAudioUrl] = useState<string | null>(null);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState<string | null>(null);

  // Pre-recorded Audio Transcription
  const [audioFile, setAudioFile] = useState<{
    name: string;
    data: string;
    mimeType: string;
  } | null>(null);
  const [transcribeResult, setTranscribeResult] = useState('');
  const [transcribing, setTranscribing] = useState(false);
  const [transcribeError, setTranscribeError] = useState<string | null>(null);

  // Lyria Music Generation
  const [musicPrompt, setMusicPrompt] = useState(
    `Upbeat minimalist electronic lo-fi beat with crisp percussion for a ${platform} creator studio montage`
  );
  const [musicMode, setMusicMode] = useState<'clip' | 'pro'>('clip');
  const [musicAudioUrl, setMusicAudioUrl] = useState<string | null>(null);
  const [musicLyrics, setMusicLyrics] = useState('');
  const [musicLoading, setMusicLoading] = useState(false);
  const [musicError, setMusicError] = useState<string | null>(null);

  const stopLiveSession = () => {
    if (processorRef.current) {
      processorRef.current.disconnect();
      processorRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (inputCtxRef.current) {
      inputCtxRef.current.close().catch(() => {});
      inputCtxRef.current = null;
    }
    if (outputCtxRef.current) {
      outputCtxRef.current.close().catch(() => {});
      outputCtxRef.current = null;
    }
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    activeSourcesRef.current = [];
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    setLiveConnected(false);
    setInterimText('');
  };

  useEffect(() => {
    return () => {
      stopLiveSession();
    };
  }, []);

  const startLiveSession = async () => {
    stopLiveSession();
    setLiveError(null);
    setLiveTranscripts([]);

    try {
      if (!adminToken.trim()) {
        throw new Error('Enter PULSECRAFT_ADMIN_TOKEN in Server Control or Platform Connectors before starting a billable live session.');
      }

      const ticketResponse = await fetch('/api/live/ticket', {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      const ticketData = (await ticketResponse.json()) as { ticket?: string; error?: string };
      if (!ticketResponse.ok || !ticketData.ticket) {
        throw new Error(ticketData.error || 'Unable to authorize a live voice session.');
      }

      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;

      const inputCtx = new AudioContext({ sampleRate: 16000 });
      const outputCtx = new AudioContext({ sampleRate: 24000 });
      inputCtxRef.current = inputCtx;
      outputCtxRef.current = outputCtx;
      nextStartTimeRef.current = outputCtx.currentTime;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const qs = new URLSearchParams({
        mode: liveMode,
        voice: liveVoice,
        thinking: liveThinking,
        platform,
        ticket: ticketData.ticket,
      });
      const ws = new WebSocket(`${proto}//${window.location.host}/ws/live?${qs}`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        const msg = JSON.parse(event.data) as {
          connected?: boolean;
          audio?: string;
          interrupted?: boolean;
          inputTranscript?: string;
          outputTranscript?: string;
          interimTranscript?: string;
          transcript?: string;
          error?: string;
          closed?: boolean;
        };

        if (msg.error) {
          setLiveError(msg.error);
          stopLiveSession();
          return;
        }
        if (msg.connected) {
          setLiveConnected(true);
        }
        if (msg.interrupted) {
          for (const src of activeSourcesRef.current) {
            try {
              src.stop();
            } catch {
              // ignore
            }
          }
          activeSourcesRef.current = [];
          if (outputCtxRef.current) {
            nextStartTimeRef.current = outputCtxRef.current.currentTime;
          }
        }
        if (msg.audio && outputCtxRef.current) {
          const float32 = base64PcmToFloat32(msg.audio);
          const buffer = outputCtxRef.current.createBuffer(
            1,
            float32.length,
            24000
          );
          buffer.copyToChannel(float32, 0);
          const source = outputCtxRef.current.createBufferSource();
          source.buffer = buffer;
          source.connect(outputCtxRef.current.destination);

          const startAt = Math.max(
            outputCtxRef.current.currentTime,
            nextStartTimeRef.current
          );
          source.start(startAt);
          nextStartTimeRef.current = startAt + buffer.duration;
          activeSourcesRef.current.push(source);
          source.onended = () => {
            activeSourcesRef.current = activeSourcesRef.current.filter(
              (s) => s !== source
            );
          };
        }
        if (msg.inputTranscript) {
          setLiveTranscripts((prev) => [
            ...prev,
            { who: 'You', text: msg.inputTranscript! },
          ]);
        }
        if (msg.outputTranscript) {
          setLiveTranscripts((prev) => [
            ...prev,
            { who: 'Agent', text: msg.outputTranscript! },
          ]);
        }
        if (msg.interimTranscript) {
          setInterimText(msg.interimTranscript);
        }
        if (msg.transcript) {
          setInterimText('');
          setLiveTranscripts((prev) => [
            ...prev,
            { who: 'Transcript', text: msg.transcript! },
          ]);
        }
        if (msg.closed) {
          stopLiveSession();
        }
      };

      ws.onerror = () => {
        setLiveError('WebSocket connection error.');
        stopLiveSession();
      };

      const source = inputCtx.createMediaStreamSource(stream);
      const processor = inputCtx.createScriptProcessor(4096, 1, 1);
      processorRef.current = processor;
      source.connect(processor);
      processor.connect(inputCtx.destination);

      processor.onaudioprocess = (e) => {
        if (wsRef.current?.readyState !== WebSocket.OPEN) return;
        const base64 = pcmFloat32ToBase64(e.inputBuffer.getChannelData(0));
        wsRef.current.send(JSON.stringify({ audio: base64 }));
      };
    } catch (err) {
      setLiveError(
        err instanceof Error ? err.message : 'Microphone access failed.'
      );
      stopLiveSession();
    }
  };

  const handleGenerateTts = async (e: React.FormEvent) => {
    e.preventDefault();
    setTtsError(null);
    setTtsLoading(true);
    try {
      const res = await fetch('/api/ai/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          ttsMode === 'single'
            ? {
                mode: 'single',
                text: ttsScript,
                style: ttsStyle,
                voiceName: ttsVoice,
              }
            : {
                mode: 'dialogue',
                speakerA,
                speakerB,
              }
        ),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'TTS generation failed.');
      setTtsAudioUrl(data.audioDataUrl);
    } catch (err) {
      setTtsError(err instanceof Error ? err.message : 'TTS error');
    } finally {
      setTtsLoading(false);
    }
  };

  const handleTranscribeFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioFile) return;
    setTranscribeError(null);
    setTranscribing(true);
    try {
      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          data: audioFile.data,
          mimeType: audioFile.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Transcription failed.');
      setTranscribeResult(data.transcript || '');
    } catch (err) {
      setTranscribeError(
        err instanceof Error ? err.message : 'Transcription error'
      );
    } finally {
      setTranscribing(false);
    }
  };

  const handleGenerateMusic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!musicPrompt.trim() || musicLoading) return;
    setMusicError(null);
    setMusicLoading(true);
    try {
      const res = await fetch('/api/ai/music', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: musicPrompt,
          mode: musicMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Music generation failed.');
      setMusicAudioUrl(data.audioDataUrl);
      setMusicLyrics(data.lyrics || '');
    } catch (err) {
      setMusicError(err instanceof Error ? err.message : 'Music error');
    } finally {
      setMusicLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Live Voice Copilot & Live Transcription */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Real-Time Voice Copilot & Live Dictation
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Low-latency 16kHz/24kHz audio streaming via{' '}
              <span className="font-mono">
                {liveMode === 'voice'
                  ? 'gemini-4-live (Free Tier)'
                  : 'gemini-3.5-transcribe-live (Free Tier)'}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
            <button
              type="button"
              disabled={liveConnected}
              onClick={() => setLiveMode('voice')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                liveMode === 'voice'
                  ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Voice Conversation
            </button>
            <button
              type="button"
              disabled={liveConnected}
              onClick={() => setLiveMode('transcribe')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                liveMode === 'transcribe'
                  ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Live Transcription
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {liveMode === 'voice' && (
              <>
                <select
                  aria-label="Live voice preset"
                  value={liveVoice}
                  disabled={liveConnected}
                  onChange={(e) => setLiveVoice(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  {PRESET_VOICES.map((v) => (
                    <option key={v} value={v}>
                      Voice: {v}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Live thinking depth"
                  value={liveThinking}
                  disabled={liveConnected}
                  onChange={(e) => setLiveThinking(e.target.value)}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  <option value="MINIMAL">Fast Default</option>
                  <option value="LOW">Thinking: Low</option>
                  <option value="HIGH">Thinking: High</option>
                </select>
              </>
            )}
          </div>

          {!liveConnected ? (
            <button
              type="button"
              onClick={startLiveSession}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Mic className="h-3.5 w-3.5" />
              <span>
                {liveMode === 'voice'
                  ? 'Start Voice Session'
                  : 'Start Live Transcription'}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopLiveSession}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-xs font-medium text-white hover:bg-red-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Square className="h-3.5 w-3.5" />
              <span>End Session</span>
            </button>
          )}
        </div>

        {liveError && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
            {liveError}
          </div>
        )}

        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 min-h-[120px] max-h-56 overflow-y-auto space-y-2">
          {liveConnected && (
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-700 dark:text-indigo-300">
              <Radio className="h-3.5 w-3.5" />
              <span>
                Microphone streaming live ({liveMode === 'voice' ? '24kHz voice reply active' : 'transcribing speech'})
              </span>
            </div>
          )}
          {liveTranscripts.length === 0 && !interimText && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Start a session to brainstorm hooks aloud or dictate a video script in real time.
            </p>
          )}
          {liveTranscripts.map((t, i) => (
            <div key={i} className="text-xs leading-relaxed text-slate-800 dark:text-slate-200">
              <span className="font-semibold text-slate-900 dark:text-slate-100">{t.who}: </span>
              <span>{t.text}</span>
            </div>
          ))}
          {interimText && (
            <p className="text-xs italic text-slate-500 dark:text-slate-400">{interimText}</p>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Gemini 3.8 TTS Studio */}
        <section className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Voiceover & Podcast TTS
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {ttsMode === 'single'
                  ? 'Fast single-speaker narration (gemini-3.8-flash-lite-tts · Free Tier)'
                  : 'Expressive dual-speaker podcast dialogue (gemini-3.8-flash-tts · Free Tier)'}
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setTtsMode('single')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                  ttsMode === 'single'
                    ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Single Voice
              </button>
              <button
                type="button"
                onClick={() => setTtsMode('dialogue')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                  ttsMode === 'dialogue'
                    ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                Two-Speaker Podcast
              </button>
            </div>
          </div>

          <form onSubmit={handleGenerateTts} className="space-y-4">
            {ttsMode === 'single' ? (
              <>
                <textarea
                  rows={3}
                  value={ttsScript}
                  onChange={(e) => setTtsScript(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={ttsStyle}
                    onChange={(e) => setTtsStyle(e.target.value)}
                    placeholder="Voice style direction"
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                  />
                  <select
                    value={ttsVoice}
                    onChange={(e) => setTtsVoice(e.target.value)}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-800 dark:text-slate-200"
                  >
                    {PRESET_VOICES.map((v) => (
                      <option key={v} value={v}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <div className="space-y-3">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={speakerA.name}
                      onChange={(e) =>
                        setSpeakerA({ ...speakerA, name: e.target.value })
                      }
                      className="w-24 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2 py-1 text-xs font-medium"
                    />
                    <select
                      value={speakerA.voice}
                      onChange={(e) =>
                        setSpeakerA({ ...speakerA, voice: e.target.value })
                      }
                      className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2 py-1 text-xs"
                    >
                      {PRESET_VOICES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={speakerA.style}
                      onChange={(e) =>
                        setSpeakerA({ ...speakerA, style: e.target.value })
                      }
                      className="flex-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2 py-1 text-xs"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={speakerA.text}
                    onChange={(e) =>
                      setSpeakerA({ ...speakerA, text: e.target.value })
                    }
                    className="w-full rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs"
                  />
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-3 space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={speakerB.name}
                      onChange={(e) =>
                        setSpeakerB({ ...speakerB, name: e.target.value })
                      }
                      className="w-24 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2 py-1 text-xs font-medium"
                    />
                    <select
                      value={speakerB.voice}
                      onChange={(e) =>
                        setSpeakerB({ ...speakerB, voice: e.target.value })
                      }
                      className="rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2 py-1 text-xs"
                    >
                      {PRESET_VOICES.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={speakerB.style}
                      onChange={(e) =>
                        setSpeakerB({ ...speakerB, style: e.target.value })
                      }
                      className="flex-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2 py-1 text-xs"
                    />
                  </div>
                  <textarea
                    rows={2}
                    value={speakerB.text}
                    onChange={(e) =>
                      setSpeakerB({ ...speakerB, text: e.target.value })
                    }
                    className="w-full rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={ttsLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
            >
              {ttsLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              <span>{ttsLoading ? 'Synthesizing...' : 'Generate Speech'}</span>
            </button>
          </form>

          {ttsError && (
            <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
              {ttsError}
            </div>
          )}

          {ttsAudioUrl && (
            <audio src={ttsAudioUrl} controls className="w-full" />
          )}
        </section>

        {/* Lyria Music + Pre-recorded Transcription */}
        <div className="xl:col-span-6 space-y-6">
          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                  Royalty-Free Soundtrack Studio
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Original social clips & full tracks via Lyria 3 (Paid Key)
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80">
                <button
                  type="button"
                  onClick={() => setMusicMode('clip')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                    musicMode === 'clip'
                      ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  30s Clip
                </button>
                <button
                  type="button"
                  onClick={() => setMusicMode('pro')}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md ${
                    musicMode === 'pro'
                      ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Full Track (Pro)
                </button>
              </div>
            </div>

            <form onSubmit={handleGenerateMusic} className="space-y-3">
              <textarea
                rows={2}
                value={musicPrompt}
                onChange={(e) => setMusicPrompt(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={musicLoading || !musicPrompt.trim()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {musicLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Music className="h-3.5 w-3.5" />
                )}
                <span>
                  {musicLoading ? 'Composing...' : 'Generate Soundtrack'}
                </span>
              </button>
            </form>

            {musicError && (
              <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
                {musicError}
              </div>
            )}

            {musicAudioUrl && (
              <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <audio src={musicAudioUrl} controls className="w-full" />
                {musicLyrics && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 whitespace-pre-wrap">
                    {musicLyrics}
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
                Voice Memo & Podcast Transcription
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Transcribe uploaded audio files via{' '}
                <span className="font-mono">gemini-3.5-transcribe</span> (Free Tier)
              </p>
            </div>

            <form onSubmit={handleTranscribeFile} className="flex flex-wrap items-center gap-3">
              <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <FileAudio className="h-3.5 w-3.5" />
                <span className="truncate max-w-[220px]">
                  {audioFile ? audioFile.name : 'Choose Audio File (.mp3, .wav, .m4a)'}
                </span>
                <input
                  type="file"
                  accept="audio/*"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    const enc = await fileToBase64(f);
                    setAudioFile({ name: f.name, ...enc });
                  }}
                  className="sr-only"
                />
              </label>

              <button
                type="submit"
                disabled={!audioFile || transcribing}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
              >
                {transcribing ? 'Transcribing...' : 'Transcribe Audio'}
              </button>
            </form>

            {transcribeError && (
              <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
                {transcribeError}
              </div>
            )}

            {transcribeResult && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-3.5 text-xs leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                {transcribeResult}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
