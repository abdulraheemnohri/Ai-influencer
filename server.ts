import http from 'node:http';
import { parse } from 'node:url';
import next from 'next';
import { WebSocketServer, type WebSocket } from 'ws';
import { startSchedulerWorker } from './lib/scheduler-worker';
import { isAllowedWebSocketOrigin } from './lib/ws-security';
import { consumeLiveTicket } from './lib/live-tickets';
import { hydrateLocalConfigIntoProcessEnv } from './lib/local-vault';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  type LiveServerMessage,
} from '@google/genai';

hydrateLocalConfigIntoProcessEnv();

const dev = process.env.NODE_ENV !== 'production';
// Bind to loopback by default. LAN access must be explicitly enabled by the operator.
const hostname = process.env.PULSECRAFT_HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// Create Live API clients per session so a key added or rotated in Local
// Settings takes effect without restarting the local server.
function createLiveAi(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    apiVersion: 'v1beta',
    httpOptions: {
      headers: { 'User-Agent': 'aistudio-build' },
    },
  });
}

const ALLOWED_VOICES = new Set(['Zephyr', 'Puck', 'Kore', 'Fenrir', 'Charon']);
const ALLOWED_PLATFORMS = new Set(['Instagram', 'TikTok', 'YouTube', 'X', 'LinkedIn', 'Facebook', 'Threads', 'Pinterest', 'Snapchat', 'Reddit', 'All Social Platforms']);
const LIVE_MAX_PAYLOAD_BYTES = 1024 * 1024;

function getAllowedWebSocketOrigins(): string[] {
  const origins: string[] = [];
  if (process.env.APP_URL) origins.push(process.env.APP_URL);
  if (hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1') {
    origins.push(`http://localhost:${port}`, `http://127.0.0.1:${port}`);
  }
  const extra = (process.env.PULSECRAFT_WS_ALLOWED_ORIGINS || '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  origins.push(...extra);
  // Never derive trusted browser origins from request Host or forwarded headers.
  return origins;
}

function getLiveConnectionLimit(): number {
  const configured = Number(process.env.PULSECRAFT_WS_MAX_CONNECTIONS || 4);
  return Number.isFinite(configured)
    ? Math.max(1, Math.min(32, Math.floor(configured)))
    : 4;
}

function resolveThinkingLevel(level: string | null): ThinkingLevel | undefined {
  if (level === 'LOW') return ThinkingLevel.LOW;
  if (level === 'MEDIUM') return ThinkingLevel.MEDIUM;
  if (level === 'HIGH') return ThinkingLevel.HIGH;
  return undefined;
}

app.prepare().then(() => {
  const server = http.createServer((req, res) => {
    const parsedUrl = parse(req.url || '/', true);
    handle(req, res, parsedUrl);
  });

  const wss = new WebSocketServer({ noServer: true, maxPayload: LIVE_MAX_PAYLOAD_BYTES });

  server.on('upgrade', (req, socket, head) => {
    const parsedUrl = parse(req.url || '/', true);
    if (parsedUrl.pathname !== '/ws/live') {
      socket.destroy();
      return;
    }

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    const allowed = isAllowedWebSocketOrigin(
      origin,
      getAllowedWebSocketOrigins(),
      process.env.PULSECRAFT_WS_ALLOW_NO_ORIGIN === 'true',
    );
    if (!allowed) {
      socket.write('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    if (wss.clients.size >= getLiveConnectionLimit()) {
      socket.write('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    const ticket = typeof parsedUrl.query.ticket === 'string'
      ? parsedUrl.query.ticket
      : undefined;
    if (!consumeLiveTicket(ticket)) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const parsedUrl = parse(req.url || '/', true);
    const mode = parsedUrl.query.mode === 'transcribe' ? 'transcribe' : 'voice';
    const requestedVoice =
      typeof parsedUrl.query.voice === 'string' && ALLOWED_VOICES.has(parsedUrl.query.voice)
        ? parsedUrl.query.voice
        : 'Zephyr';
    const requestedPlatform = typeof parsedUrl.query.platform === 'string'
      ? parsedUrl.query.platform.trim()
      : '';
    const platform = ALLOWED_PLATFORMS.has(requestedPlatform)
      ? requestedPlatform
      : 'All Social Platforms';
    const thinkingLevel =
      typeof parsedUrl.query.thinking === 'string'
        ? resolveThinkingLevel(parsedUrl.query.thinking)
        : undefined;

    if (!process.env.GEMINI_API_KEY) {
      clientWs.send(
        JSON.stringify({
          error: 'GEMINI_API_KEY is not configured on the server. Set it in Settings > Secrets.',
        })
      );
      clientWs.close();
      return;
    }

    const liveAi = createLiveAi();
    let session: any = null;
    let isClosed = false;

    const sendSafe = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === clientWs.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      if (mode === 'transcribe') {
        session = await liveAi.live.connect({
          model: 'gemini-3.5-transcribe-live',
          config: {
            responseModalities: [Modality.TEXT],
            inputAudioTranscription: {
              languageCodes: [],
            },
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.interimInputTranscription?.text) {
                sendSafe({
                  interimTranscript: content.interimInputTranscription.text,
                });
              }
              if (content?.inputTranscription?.text) {
                sendSafe({
                  transcript: content.inputTranscription.text,
                });
              }
            },
            onerror: (err: unknown) => {
              sendSafe({
                error: err instanceof Error ? err.message : 'Live transcription error',
              });
            },
            onclose: () => {
              if (!isClosed) {
                sendSafe({ closed: true });
              }
            },
          },
        });
      } else {
        session = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: requestedVoice },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            ...(thinkingLevel ? { thinkingConfig: { thinkingLevel } } : {}),
            systemInstruction: `You are PulseCraft, an executive social media influencer strategist and creative director specializing in ${platform}. Keep spoken guidance punchy, practical, and tailored to hooks, retention, brand deals, and creator monetization.`,
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                sendSafe({ inputTranscript: content.inputTranscription.text });
              }
              if (content?.outputTranscription?.text) {
                sendSafe({ outputTranscript: content.outputTranscription.text });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendSafe({ audio: part.inlineData.data });
                }
              }
              if (content?.interrupted) {
                sendSafe({ interrupted: true });
              }
              if (content?.interactionStatus) {
                sendSafe({ interactionStatus: content.interactionStatus });
              }
            },
            onerror: (err: unknown) => {
              sendSafe({
                error: err instanceof Error ? err.message : 'Live voice session error',
              });
            },
            onclose: () => {
              if (!isClosed) {
                sendSafe({ closed: true });
              }
            },
          },
        });
      }

      // The browser can disconnect while the upstream Gemini session is
      // still being established. Close the upstream session after connect
      // resolves rather than leaking a billable live connection.
      if (isClosed) {
        try {
          session?.close?.();
        } catch {
          // ignore upstream cleanup errors
        }
        return;
      }

      sendSafe({ connected: true, mode, voice: requestedVoice });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      sendSafe({ error: `Failed to connect Live session: ${message}` });
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!session || isClosed) return;
      try {
        const msg = JSON.parse(raw.toString()) as {
          audio?: unknown;
          video?: unknown;
          text?: unknown;
        };
        if (typeof msg.audio === 'string' && msg.audio.length > 0 && msg.audio.length <= 900_000) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (typeof msg.video === 'string' && msg.video.length > 0 && msg.video.length <= 900_000) {
          session.sendRealtimeInput({
            video: { data: msg.video, mimeType: 'image/jpeg' },
          });
        } else if (typeof msg.text === 'string' && msg.text.trim() && msg.text.length <= 10_000 && mode === 'voice') {
          session.sendRealtimeInput({
            text: msg.text,
          });
        } else {
          sendSafe({ error: 'Unsupported or oversized live message. Audio/video must be <= 900 KB and text <= 10,000 characters.' });
        }
      } catch (err) {
        sendSafe({
          error: err instanceof Error ? err.message : 'Failed to forward audio stream',
        });
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      if (session && typeof session.close === 'function') {
        try {
          session.close();
        } catch {
          // ignore close errors
        }
      }
    });
  });

  server.listen(port, hostname, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
    startSchedulerWorker();
  });
});
