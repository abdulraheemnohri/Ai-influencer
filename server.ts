import http from 'node:http';
import { parse } from 'node:url';
import next from 'next';
import { WebSocketServer, type WebSocket } from 'ws';
import { startSchedulerWorker } from '@/lib/scheduler-worker';
import {
  GoogleGenAI,
  Modality,
  ThinkingLevel,
  type LiveServerMessage,
} from '@google/genai';

const dev = process.env.NODE_ENV !== 'production';
const hostname = '0.0.0.0';
const port = Number(process.env.PORT || 3000);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

// Dedicated v1beta client for Live API (BidiGenerateContent)
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VOICES = new Set(['Zephyr', 'Puck', 'Kore', 'Fenrir', 'Charon']);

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

  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const parsedUrl = parse(req.url || '/', true);
    if (parsedUrl.pathname === '/ws/live') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
    // Leave other upgrade paths (if any) untouched
  });

  wss.on('connection', async (clientWs: WebSocket, req) => {
    const parsedUrl = parse(req.url || '/', true);
    const mode = parsedUrl.query.mode === 'transcribe' ? 'transcribe' : 'voice';
    const requestedVoice =
      typeof parsedUrl.query.voice === 'string' && ALLOWED_VOICES.has(parsedUrl.query.voice)
        ? parsedUrl.query.voice
        : 'Zephyr';
    const platform =
      typeof parsedUrl.query.platform === 'string' && parsedUrl.query.platform.trim()
        ? parsedUrl.query.platform.trim().slice(0, 40)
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
          audio?: string;
          video?: string;
          text?: string;
        };
        if (msg.audio) {
          session.sendRealtimeInput({
            audio: { data: msg.audio, mimeType: 'audio/pcm;rate=16000' },
          });
        } else if (msg.video) {
          session.sendRealtimeInput({
            video: { data: msg.video, mimeType: 'image/jpeg' },
          });
        } else if (msg.text && mode === 'voice') {
          session.sendRealtimeInput({
            text: msg.text,
          });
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
