import http from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { GoogleGenAI, Modality, ThinkingLevel, Type } from '@google/genai';
import type { LiveServerMessage, FunctionDeclaration } from '@google/genai';
import { requireAuth } from './src/middleware/auth.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import {
  getUserWorkspaceData,
  syncUserWorkspaceData,
  deleteUserItemsByClientIds,
} from './src/db/users.ts';
import {
  withPermanentFemalePersona,
  enforceFeminineSelfReferences,
  normalizeFemaleVoiceName,
} from './services/femalePersona.ts';

function getCliArg(flag: string): string | undefined {
  const args = process.argv.slice(2);
  for (let i = 0; i < args.length; i++) {
    if (args[i] === flag && args[i + 1] && !args[i + 1].startsWith('--')) {
      return args[i + 1];
    }
    if (args[i].startsWith(`${flag}=`)) {
      return args[i].slice(flag.length + 1);
    }
  }
  return undefined;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, 'dist');
const IS_PROD = process.env.NODE_ENV === 'production';
const cliPort = getCliArg('--port');
const cliHost = getCliArg('--host');
const nginxPort = process.env.NGINX_PORT?.trim();
const envPort = process.env.PORT?.trim();
const defaultAppPort = process.env.DEFAULT_APP_PORT?.trim() || '3000';
const resolvedPortStr =
  cliPort ||
  (envPort && (!nginxPort || envPort !== nginxPort) ? envPort : defaultAppPort);
const PORT = parseInt(resolvedPortStr, 10) || 3000;
const HOST = cliHost || process.env.HOST || '0.0.0.0';

const TEXT_MODELS = [
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
];

const THINKING_MODELS = [
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-3.1-pro-preview',
  'gemini-3.1-flash-lite',
];

const IMAGE_MODELS = [
  'gemini-3.1-flash-lite-image',
  'gemini-nano-banana-2.1',
];

const TTS_MODELS = [
  'gemini-3.8-flash-lite-tts',
  'gemini-2.5-flash-preview-tts',
  'gemini-2.5-pro-preview-tts',
];

// Cache unavailable models (e.g. 404 NOT_FOUND) for 10 minutes to avoid repeated failed round-trips
const MODEL_COOLDOWN_MS = 10 * 60 * 1000;
const modelCooldownUntil = new Map<string, number>();

function getAvailableModels(candidates: string[]): string[] {
  const now = Date.now();
  const active = candidates.filter((m) => (modelCooldownUntil.get(m) || 0) <= now);
  return active.length > 0 ? active : candidates;
}

function markModelCooldownIfUnsupported(modelName: string, classified: { status: number; message: string }) {
  if (
    classified.status === 404 ||
    classified.message.includes('NOT_FOUND') ||
    classified.message.includes('is not found')
  ) {
    modelCooldownUntil.set(modelName, Date.now() + MODEL_COOLDOWN_MS);
  }
}

const SET_ALARM_DECLARATION: FunctionDeclaration = {
  name: 'setAlarm',
  description:
    'Schedules a local alarm notification for the user at a specific clock time or after a relative number of minutes.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      time: {
        type: Type.STRING,
        description: '24-hour clock time in HH:mm format, e.g. "07:30" or "18:45".',
      },
      relativeMinutes: {
        type: Type.NUMBER,
        description: 'Number of minutes from now when the alarm should ring, if the user asked for a relative duration like "in 5 minutes".',
      },
      date: {
        type: Type.STRING,
        description: 'Optional YYYY-MM-DD date if explicitly specified (e.g. tomorrow).',
      },
      label: {
        type: Type.STRING,
        description: 'Optional short label for the alarm, e.g. "Morning Walk" or "Take Medicine".',
      },
    },
  },
};

const SET_THEME_DECLARATION: FunctionDeclaration = {
  name: 'setTheme',
  description:
    'Changes the visual theme / color mode of the Urfi application whenever the user asks to switch, change, or set the theme, colors, or light/dark mode.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      themeId: {
        type: Type.STRING,
        description:
          'One of: "deep-black-emerald", "navy-gold", "ilyas-cyber", "dynamic-mood", "neural-aurora", "urfi-futuristic", "dark", "light", "sunset-gold", "cyber-violet", "time-of-day".',
      },
    },
    required: ['themeId'],
  },
};

const SET_REMINDER_DECLARATION: FunctionDeclaration = {
  name: 'setReminder',
  description:
    'Creates a reminder for the user with a short title, clock time, or relative minutes from now.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      title: {
        type: Type.STRING,
        description: 'Short reminder title, e.g. "Call Ahmed" or "Drink water".',
      },
      time: {
        type: Type.STRING,
        description: 'Optional 24-hour time in HH:mm format, e.g. "18:00".',
      },
      relativeMinutes: {
        type: Type.NUMBER,
        description: 'Optional minutes from now if user said e.g. "in 15 minutes".',
      },
      date: {
        type: Type.STRING,
        description: 'Optional YYYY-MM-DD date.',
      },
    },
    required: ['title'],
  },
};

const CONTROL_DEVICE_DECLARATION: FunctionDeclaration = {
  name: 'controlDevice',
  description:
    'Controls supported device actions: flashlight on/off, live camera vision on/off/flip, opening an app by name, opening device settings (wifi, bluetooth, sound, display, notification_access, general), adjusting media volume, or opening Google Maps navigation.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      action: {
        type: Type.STRING,
        description:
          'One of: "flashlight_on", "flashlight_off", "camera_on", "camera_off", "camera_flip", "open_app", "open_settings", "navigate", "volume".',
      },
      target: {
        type: Type.STRING,
        description:
          'App name (e.g. "YouTube", "WhatsApp"), setting key ("wifi", "bluetooth", "sound", "display", "notification_access"), or destination for navigate.',
      },
      levelPercent: {
        type: Type.NUMBER,
        description: 'Volume percentage 0-100 when action is "volume".',
      },
    },
    required: ['action'],
  },
};

function getServerApiKey(): string {
  return (process.env.GEMINI_API_KEY || process.env.API_KEY || '').trim();
}

let cachedKey = getServerApiKey();
let sharedAi: GoogleGenAI | null = cachedKey
  ? new GoogleGenAI({
      apiKey: cachedKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;
let sharedBetaAi: GoogleGenAI | null = cachedKey
  ? new GoogleGenAI({
      apiKey: cachedKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    })
  : null;

function createAiClient(apiVersion?: string): GoogleGenAI {
  const apiKey = getServerApiKey();
  if (!apiKey) {
    const err = new Error('Server GEMINI_API_KEY is not configured. Please check it in Settings > Secrets.');
    (err as any).status = 503;
    (err as any).isMissingKey = true;
    throw err;
  }
  if (apiKey !== cachedKey) {
    cachedKey = apiKey;
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
    sharedBetaAi = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  if (apiVersion === 'v1beta') {
    if (!sharedBetaAi) {
      sharedBetaAi = new GoogleGenAI({
        apiKey,
        apiVersion: 'v1beta',
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
    }
    return sharedBetaAi;
  }
  if (!sharedAi) {
    sharedAi = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return sharedAi;
}

function classifyGeminiError(err: any): { status: number; message: string; stopRetry: boolean } {
  const rawMsg = String(err?.message || err || 'Gemini API request failed');
  const rawStatus = Number(err?.status || err?.code || 0);

  if (err?.isMissingKey || rawMsg.includes('GEMINI_API_KEY is not configured')) {
    return { status: 503, message: rawMsg, stopRetry: true };
  }
  if (rawStatus === 400 && rawMsg.includes('API_KEY_INVALID')) {
    return { status: 400, message: 'API_KEY_INVALID: Please check your GEMINI_API_KEY in Settings > Secrets.', stopRetry: true };
  }
  if (rawStatus === 403 || rawMsg.includes('PERMISSION_DENIED') || rawMsg.includes('API_KEY_INVALID')) {
    return { status: 403, message: 'PERMISSION_DENIED: Gemini API permission denied. Please verify GEMINI_API_KEY in Settings > Secrets.', stopRetry: true };
  }
  if (rawStatus === 429 || rawMsg.includes('RESOURCE_EXHAUSTED') || rawMsg.includes('429')) {
    return { status: 429, message: 'RESOURCE_EXHAUSTED: API quota limit exceeded. Please try again shortly or check your plan in Settings > Secrets.', stopRetry: false };
  }
  if (rawStatus === 503 || rawMsg.includes('UNAVAILABLE')) {
    return { status: 503, message: rawMsg, stopRetry: false };
  }
  if (rawStatus === 404 || rawMsg.includes('NOT_FOUND')) {
    return { status: 404, message: rawMsg, stopRetry: false };
  }
  return { status: rawStatus >= 400 && rawStatus < 600 ? rawStatus : 500, message: rawMsg, stopRetry: false };
}

function buildGenConfig(
  modelName: string,
  options: {
    systemInstruction?: string;
    isThinkingMode?: boolean;
    voiceLatency?: boolean;
    maxOutputTokens?: number;
    tools?: any[];
    temperature?: number;
  }
): Record<string, any> {
  const config: Record<string, any> = {};
  config.systemInstruction = withPermanentFemalePersona(options.systemInstruction);
  const isGemini4 = modelName.startsWith('gemini-4-');
  if (!isGemini4 && typeof options.temperature === 'number') {
    config.temperature = options.temperature;
  }
  if (options.isThinkingMode) {
    if (isGemini4) {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.MEDIUM };
    } else {
      config.thinkingConfig = { thinkingBudget: 8192 };
    }
  } else if (isGemini4) {
    // gemini-4-hydrogen supports LOW/MEDIUM (MINIMAL returns 400 INVALID_ARGUMENT)
    config.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
  } else if (options.voiceLatency) {
    config.thinkingConfig = { thinkingBudget: 0 };
  }
  if (typeof options.maxOutputTokens === 'number' && options.maxOutputTokens > 0) {
    config.maxOutputTokens = options.maxOutputTokens;
  } else if (options.voiceLatency) {
    config.maxOutputTokens = 320;
  }
  if (options.tools && options.tools.length > 0) {
    config.tools = options.tools;
  }
  return config;
}

function extractGroundingSources(response: any): { title: string; uri: string }[] {
  const sources: { title: string; uri: string }[] = [];
  const candidate = response?.candidates?.[0];
  const groundingChunks = candidate?.groundingMetadata?.groundingChunks;
  if (Array.isArray(groundingChunks)) {
    for (const chunk of groundingChunks) {
      if (chunk?.web?.uri) {
        sources.push({
          title: chunk.web.title || chunk.web.uri,
          uri: chunk.web.uri,
        });
      }
    }
  }
  return sources;
}

function createProceduralCyberSvg(userPrompt: string): string {
  const safeText = userPrompt.slice(0, 45).replace(/["'<>&]/g, '');
  const id = Math.floor(Math.random() * 10000);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
  <defs>
    <radialGradient id="bgGrad${id}" cx="50%" cy="50%" r="70%">
      <stop offset="0%" stop-color="#0B1530" />
      <stop offset="60%" stop-color="#050816" />
      <stop offset="100%" stop-color="#020308" />
    </radialGradient>
    <linearGradient id="neonCyan${id}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#00E5FF" />
      <stop offset="50%" stop-color="#00BFFF" />
      <stop offset="100%" stop-color="#7C4DFF" />
    </linearGradient>
    <filter id="glow${id}" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
  </defs>
  <rect width="600" height="600" fill="url(#bgGrad${id})" />
  <g stroke="rgba(0,191,255,0.08)" stroke-width="1">
    <line x1="0" y1="150" x2="600" y2="150" />
    <line x1="0" y1="300" x2="600" y2="300" />
    <line x1="0" y1="450" x2="600" y2="450" />
    <line x1="150" y1="0" x2="150" y2="600" />
    <line x1="300" y1="0" x2="300" y2="600" />
    <line x1="450" y1="0" x2="450" y2="600" />
  </g>
  <circle cx="300" cy="300" r="230" fill="none" stroke="rgba(0,229,255,0.15)" stroke-width="1" stroke-dasharray="8 6" />
  <circle cx="300" cy="300" r="190" fill="none" stroke="url(#neonCyan${id})" stroke-width="2" filter="url(#glow${id})" opacity="0.8" />
  <circle cx="300" cy="300" r="140" fill="none" stroke="rgba(124,77,255,0.4)" stroke-width="1.5" stroke-dasharray="16 10" />
  <circle cx="300" cy="300" r="80" fill="none" stroke="#00E5FF" stroke-width="3" filter="url(#glow${id})" />
  <circle cx="300" cy="300" r="25" fill="#00E5FF" filter="url(#glow${id})" opacity="0.9" />
  <g stroke="#00E5FF" stroke-width="2" filter="url(#glow${id})">
    <line x1="280" y1="300" x2="320" y2="300" />
    <line x1="300" y1="280" x2="300" y2="320" />
    <path d="M 40 60 L 40 40 L 60 40" fill="none" />
    <path d="M 540 40 L 560 40 L 560 60" fill="none" />
    <path d="M 40 540 L 40 560 L 60 560" fill="none" />
    <path d="M 540 560 L 560 560 L 560 540" fill="none" />
  </g>
  <circle cx="200" cy="200" r="4" fill="#00E5FF" filter="url(#glow${id})" />
  <circle cx="400" cy="200" r="4" fill="#7C4DFF" filter="url(#glow${id})" />
  <circle cx="200" cy="400" r="4" fill="#7C4DFF" filter="url(#glow${id})" />
  <circle cx="400" cy="400" r="4" fill="#00E5FF" filter="url(#glow${id})" />
  <text x="300" y="90" font-family="monospace" font-size="16" font-weight="bold" fill="#00E5FF" text-anchor="middle" letter-spacing="4" filter="url(#glow${id})">
    ILYAS AI // NEURAL SYNTHESIS
  </text>
  <text x="300" y="510" font-family="monospace" font-size="13" fill="#A78BFA" text-anchor="middle" letter-spacing="2">
    ${safeText}
  </text>
  <text x="300" y="535" font-family="monospace" font-size="10" fill="rgba(154,164,178,0.7)" text-anchor="middle" letter-spacing="1">
    RESOLUTION 8K // CYBER AESTHETIC
  </text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

async function startServer() {
  const app = express();
  app.use(
    express.json({
      limit: '50mb',
      verify: (req: any, _res, buf) => {
        if (req.originalUrl && String(req.originalUrl).startsWith('/api/whatsapp/webhook')) {
          req.rawBody = buf;
        }
      },
    })
  );

  // Health check endpoints
  app.get(['/healthz', '/_health', '/health'], (_req: Request, res: Response) => {
    res.status(200).type('text/plain; charset=utf-8').send('OK');
  });

  // Server Gemini configuration status (never exposes key)
  app.get('/api/gemini/status', (_req: Request, res: Response) => {
    res.json({
      configured: Boolean(getServerApiKey()),
      models: {
        live: 'gemini-4-live',
        text: 'gemini-4-hydrogen',
        reasoning: 'gemini-4-neon',
        tts: 'gemini-3.8-flash-lite-tts',
      },
    });
  });

function wrapPcmAsWav(audioBuffer: Buffer, rawMimeType?: string): { buffer: Buffer; mimeType: string } {
  const mime = (rawMimeType || '').toLowerCase();
  // Already a container format playable directly by HTMLAudioElement
  if (
    mime.includes('wav') ||
    mime.includes('mpeg') ||
    mime.includes('mp3') ||
    mime.includes('ogg') ||
    mime.includes('webm') ||
    mime.includes('aac') ||
    (audioBuffer.length >= 4 && audioBuffer.subarray(0, 4).toString('ascii') === 'RIFF')
  ) {
    return { buffer: audioBuffer, mimeType: rawMimeType || 'audio/wav' };
  }

  const rateMatch = mime.match(/rate=(\d+)/i);
  const channelsMatch = mime.match(/channels=(\d+)/i);
  const sampleRate = rateMatch ? Math.max(8000, Math.min(96000, parseInt(rateMatch[1], 10))) : 24000;
  const numChannels = channelsMatch ? Math.max(1, Math.min(2, parseInt(channelsMatch[1], 10))) : 1;
  const bitsPerSample = 16;
  const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataSize = audioBuffer.length;

  const header = Buffer.alloc(44);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(36 + dataSize, 4);
  header.write('WAVE', 8, 'ascii');
  header.write('fmt ', 12, 'ascii');
  header.writeUInt32LE(16, 16); // PCM subchunk size
  header.writeUInt16LE(1, 20); // PCM audio format
  header.writeUInt16LE(numChannels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36, 'ascii');
  header.writeUInt32LE(dataSize, 40);

  return {
    buffer: Buffer.concat([header, audioBuffer]),
    mimeType: 'audio/wav',
  };
}

  // Server-side Text-to-Speech (TTS) synthesis endpoint
  app.post('/api/tts', async (req: Request, res: Response) => {
    try {
      const { text, voice, style, binary } = req.body || {};
      const wantsBinary =
        binary === true || String(req.query?.format || '').toLowerCase() === 'binary';
      if (!text || typeof text !== 'string') {
        res.status(400).json({ error: 'Text string is required for TTS' });
        return;
      }

      const ai = createAiClient('v1beta');
      const selectedVoice = normalizeFemaleVoiceName(voice);
      const defaultStyle =
        'A crystal-clear, soft, warm, natural Pakistani female voice speaking fluent Roman Urdu, Urdu, and English with gentle feminine grace, crisp enunciation, and polite conversational cadence. Strictly female voice.';
      const cleanSpeechInput = text.slice(0, 1500).trim();

      const ttsModels = getAvailableModels(TTS_MODELS);

      let lastErr: any = null;
      for (const modelName of ttsModels) {
        try {
          const supportsSpeechMetadata = modelName === 'gemini-3.8-flash-lite-tts';
          const partPayload: any = supportsSpeechMetadata
            ? {
                text: cleanSpeechInput,
                speechMetadata: { style: style || defaultStyle },
              }
            : { text: cleanSpeechInput };

          const response = await ai.models.generateContent({
            model: modelName,
            contents: [{ role: 'user', parts: [partPayload] }],
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: selectedVoice },
                },
              },
            },
          });

          const inlinePart = response.candidates?.[0]?.content?.parts?.find(
            (p: any) => p?.inlineData?.data
          )?.inlineData;

          if (inlinePart?.data) {
            const rawBytes = Buffer.from(inlinePart.data, 'base64');
            const wrapped = wrapPcmAsWav(rawBytes, inlinePart.mimeType);
            if (wantsBinary) {
              res
                .status(200)
                .set('Content-Type', wrapped.mimeType)
                .set('Cache-Control', 'no-store')
                .set('X-TTS-Model', modelName)
                .set('X-TTS-Voice', selectedVoice)
                .send(wrapped.buffer);
              return;
            }
            res.status(200).json({
              success: true,
              audioBase64: wrapped.buffer.toString('base64'),
              mimeType: wrapped.mimeType,
              voice: selectedVoice,
              model: modelName,
            });
            return;
          }
        } catch (modelErr: any) {
          lastErr = modelErr;
          const classified = classifyGeminiError(modelErr);
          if (classified.stopRetry) {
            res.status(classified.status).json({ error: classified.message });
            return;
          }
          markModelCooldownIfUnsupported(modelName, classified);
          console.info(`TTS model ${modelName} unavailable (${classified.status}), trying next candidate...`);
        }
      }

      const classified = classifyGeminiError(lastErr || new Error('TTS audio synthesis produced no audio data'));
      res.status(classified.status).json({ error: classified.message });
    } catch (err: any) {
      const classified = classifyGeminiError(err);
      console.info('Server TTS generation notice:', classified.message);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  // Server-side Google Voice Registry discovery
  app.get('/api/voices', async (_req: Request, res: Response) => {
    const apiKey = getServerApiKey();
    if (!apiKey) {
      res.json({ voiceNames: [], source: 'live-catalog' });
      return;
    }

    try {
      const liveAi = createAiClient('v1beta');
      const listRes: any = await liveAi.voices.list({
        type: ['prebuilt'],
        page_size: 100,
      });
      const voiceNames = Array.isArray(listRes?.voices)
        ? listRes.voices.map((v: any) => v?.id || v?.display_name).filter(Boolean)
        : [];
      if (voiceNames.length > 0) {
        res.json({ voiceNames, source: 'api' });
        return;
      }
    } catch (e) {
      console.info('Live API voices discovery query returned, using Live catalog:', e);
    }

    res.json({ voiceNames: [], source: 'live-catalog' });
  });

  // Server-side chat / Q&A with optional search grounding and inline media
  app.post('/api/gemini/ask', async (req: Request, res: Response) => {
    try {
      const {
        prompt,
        conversationHistory = [],
        systemInstruction,
        useSearch = false,
        mediaBase64,
        mediaMimeType,
      } = req.body || {};

      if (!prompt && !mediaBase64) {
        res.status(400).json({ error: 'Prompt or media is required' });
        return;
      }

      const ai = createAiClient();
      const contents: any[] = [];
      const recentHistory = Array.isArray(conversationHistory) ? conversationHistory.slice(-6) : [];
      for (const msg of recentHistory) {
        if (msg?.text) {
          contents.push({
            role: msg.role === 'user' ? 'user' : 'model',
            parts: [{ text: String(msg.text).slice(0, 700) }],
          });
        }
      }

      const currentParts: any[] = [];
      if (mediaBase64 && mediaMimeType) {
        currentParts.push({
          inlineData: {
            data: mediaBase64,
            mimeType: mediaMimeType,
          },
        });
      }
      currentParts.push({ text: prompt || '' });
      contents.push({ role: 'user', parts: currentParts });

      let lastErr: any = null;
      const searchErrors: string[] = [];

      // 1. If search is requested, try googleSearch across all candidate models first
      const activeTextModels = getAvailableModels(TEXT_MODELS);
      if (useSearch) {
        for (const modelName of activeTextModels) {
          try {
            const response = await ai.models.generateContent({
              model: modelName,
              contents,
              config: buildGenConfig(modelName, {
                systemInstruction,
                temperature: 0.7,
                tools: [{ googleSearch: {} }],
              }),
            });

            const rawText = response.text || '';
            if (rawText) {
              const text = enforceFeminineSelfReferences(rawText);
              const sources = extractGroundingSources(response);
              res.json({ text, sources: sources.length > 0 ? sources : undefined });
              return;
            }
          } catch (searchErr: any) {
            lastErr = searchErr;
            const classified = classifyGeminiError(searchErr);
            searchErrors.push(`${modelName}: ${classified.status} ${classified.message}`);
            if (classified.stopRetry) {
              res.status(classified.status).json({ error: classified.message });
              return;
            }
            markModelCooldownIfUnsupported(modelName, classified);
          }
        }
        if (searchErrors.length > 0) {
          console.info('Search grounding unavailable across candidates, falling back:', searchErrors[0]);
        }
      }

      // 2. Standard generation without search tool (resilient fallback)
      for (const modelName of getAvailableModels(TEXT_MODELS)) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents,
            config: buildGenConfig(modelName, {
              systemInstruction,
              temperature: 0.7,
            }),
          });

          const rawText = response.text;
          if (rawText) {
            res.json({ text: enforceFeminineSelfReferences(rawText) });
            return;
          }
        } catch (modelErr: any) {
          lastErr = modelErr;
          const classified = classifyGeminiError(modelErr);
          if (classified.stopRetry) {
            res.status(classified.status).json({ error: classified.message });
            return;
          }
          markModelCooldownIfUnsupported(modelName, classified);
          console.info(`Model ${modelName} unavailable (${classified.status}), trying next candidate...`);
        }
      }

      const classified = classifyGeminiError(lastErr);
      res.status(classified.status).json({ error: classified.message });
    } catch (err: any) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  // Server-side generateContent (supports standard, thinking mode, multimodal inlineData, search)
  app.post('/api/gemini/generate', async (req: Request, res: Response) => {
    try {
      const {
        contents,
        systemInstruction,
        isThinkingMode = false,
        useSearch = false,
        voiceLatency = false,
        maxOutputTokens,
        temperature,
      } = req.body || {};

      if (!contents) {
        res.status(400).json({ error: 'Contents are required' });
        return;
      }

      const ai = createAiClient();
      const baseModelList = isThinkingMode
        ? THINKING_MODELS
        : voiceLatency
        ? ['gemini-3.1-flash-lite', 'gemini-4-hydrogen']
        : TEXT_MODELS;
      const candidateModels = getAvailableModels(baseModelList);
      let lastErr: any = null;

      if (useSearch) {
        for (const modelName of candidateModels) {
          try {
            const response = await ai.models.generateContent({
              model: modelName,
              contents,
              config: buildGenConfig(modelName, {
                systemInstruction,
                isThinkingMode,
                voiceLatency: Boolean(voiceLatency),
                maxOutputTokens,
                temperature: typeof temperature === 'number' ? temperature : undefined,
                tools: [{ googleSearch: {} }],
              }),
            });
            if (response.text) {
              const sources = extractGroundingSources(response);
              res.json({ text: enforceFeminineSelfReferences(response.text), sources: sources.length > 0 ? sources : undefined });
              return;
            }
          } catch (searchErr: any) {
            lastErr = searchErr;
            const classified = classifyGeminiError(searchErr);
            if (classified.stopRetry) {
              res.status(classified.status).json({ error: classified.message });
              return;
            }
            markModelCooldownIfUnsupported(modelName, classified);
          }
        }
      }

      for (const modelName of getAvailableModels(baseModelList)) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents,
            config: buildGenConfig(modelName, {
              systemInstruction,
              isThinkingMode,
              voiceLatency: Boolean(voiceLatency),
              maxOutputTokens,
              temperature: typeof temperature === 'number' ? temperature : undefined,
            }),
          });
          if (response.text) {
            res.json({ text: enforceFeminineSelfReferences(response.text) });
            return;
          }
        } catch (modelErr: any) {
          lastErr = modelErr;
          const classified = classifyGeminiError(modelErr);
          if (classified.stopRetry) {
            res.status(classified.status).json({ error: classified.message });
            return;
          }
          markModelCooldownIfUnsupported(modelName, classified);
          console.info(`Model ${modelName} unavailable (${classified.status}), trying next candidate...`);
        }
      }

      const classified = classifyGeminiError(lastErr);
      res.status(classified.status).json({ error: classified.message });
    } catch (err: any) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  // Server-side streaming generation (SSE)
  app.post('/api/gemini/generate-stream', async (req: Request, res: Response) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let clientClosed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        clientClosed = true;
      }
    });

    if (!res.writableEnded) {
      res.write(': connected\n\n');
    }

    const heartbeat = setInterval(() => {
      if (!clientClosed && !res.writableEnded) {
        res.write(': ping\n\n');
      }
    }, 4000);

    const sendEvent = (payload: Record<string, any>) => {
      if (!clientClosed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    try {
      const {
        contents,
        systemInstruction,
        isThinkingMode = false,
        useSearch = false,
        voiceLatency = false,
        maxOutputTokens,
        temperature,
      } = req.body || {};

      if (!contents) {
        sendEvent({ error: 'Contents are required', status: 400 });
        return;
      }

      const ai = createAiClient();
      const baseCandidates = isThinkingMode
        ? THINKING_MODELS
        : voiceLatency
        ? ['gemini-3.1-flash-lite', 'gemini-4-hydrogen']
        : TEXT_MODELS;
      let lastErr: any = null;
      let streamedAny = false;

      const modesToTry = useSearch ? [true, false] : [false];
      for (const withSearch of modesToTry) {
        for (const modelName of getAvailableModels(baseCandidates)) {
          if (clientClosed) return;
          try {
            const stream = await ai.models.generateContentStream({
              model: modelName,
              contents,
              config: buildGenConfig(modelName, {
                systemInstruction,
                isThinkingMode,
                voiceLatency: Boolean(voiceLatency),
                maxOutputTokens,
                temperature: typeof temperature === 'number' ? temperature : undefined,
                tools: withSearch ? [{ googleSearch: {} }] : undefined,
              }),
            });

            let sources: { title: string; uri: string }[] = [];
            for await (const chunk of stream) {
              if (clientClosed) return;
              if (chunk.text) {
                streamedAny = true;
                sendEvent({ text: chunk.text });
              }
              const chunkSources = extractGroundingSources(chunk);
              if (chunkSources.length > 0) {
                sources = chunkSources;
              }
            }

            if (streamedAny) {
              sendEvent({ done: true, sources: sources.length > 0 ? sources : undefined });
              return;
            }
          } catch (err: any) {
            lastErr = err;
            const classified = classifyGeminiError(err);
            if (classified.stopRetry || streamedAny) {
              sendEvent({ error: classified.message, status: classified.status });
              return;
            }
            markModelCooldownIfUnsupported(modelName, classified);
          }
        }
      }

      if (!streamedAny) {
        const classified = classifyGeminiError(lastErr);
        sendEvent({ error: classified.message, status: classified.status });
      } else {
        sendEvent({ done: true });
      }
    } catch (err: any) {
      const classified = classifyGeminiError(err);
      sendEvent({ error: classified.message, status: classified.status });
    } finally {
      clearInterval(heartbeat);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Server-side Image Understanding
  app.post('/api/gemini/analyze-image', async (req: Request, res: Response) => {
    try {
      const { base64, mimeType, query, systemInstruction } = req.body || {};
      if (!base64 || !mimeType) {
        res.status(400).json({ error: 'Image base64 and mimeType are required' });
        return;
      }

      const ai = createAiClient();
      let lastErr: any = null;

      for (const modelName of getAvailableModels(TEXT_MODELS)) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: [
              {
                role: 'user',
                parts: [
                  { inlineData: { data: base64, mimeType } },
                  { text: query || 'Describe this image in detail and extract all key information or text.' },
                ],
              },
            ],
            config: buildGenConfig(modelName, { systemInstruction }),
          });

          if (response.text) {
            res.json({ text: enforceFeminineSelfReferences(response.text) });
            return;
          }
        } catch (err: any) {
          lastErr = err;
          const classified = classifyGeminiError(err);
          if (classified.stopRetry) {
            res.status(classified.status).json({ error: classified.message });
            return;
          }
          markModelCooldownIfUnsupported(modelName, classified);
          console.info(`analyzeImage fallback from ${modelName}:`, classified.status);
        }
      }

      const classified = classifyGeminiError(lastErr);
      res.status(classified.status).json({ error: classified.message });
    } catch (err: any) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  // Server-side Document Analysis
  app.post('/api/gemini/analyze-document', async (req: Request, res: Response) => {
    try {
      const { content, filename, query, systemInstruction } = req.body || {};
      if (!content || !filename) {
        res.status(400).json({ error: 'Document content and filename are required' });
        return;
      }

      const ai = createAiClient();
      const promptText = query
        ? `Document Name: ${filename}\n\nDocument Text:\n${String(content).slice(0, 40000)}\n\nUser Question:\n${query}`
        : `Please summarize the key takeaways, main findings, and structure of this document:\n\nDocument Name: ${filename}\n\nDocument Text:\n${String(content).slice(0, 40000)}`;

      let lastErr: any = null;
      for (const modelName of getAvailableModels(TEXT_MODELS)) {
        try {
          const response = await ai.models.generateContent({
            model: modelName,
            contents: promptText,
            config: buildGenConfig(modelName, { systemInstruction }),
          });

          if (response.text) {
            res.json({ text: enforceFeminineSelfReferences(response.text) });
            return;
          }
        } catch (err: any) {
          lastErr = err;
          const classified = classifyGeminiError(err);
          if (classified.stopRetry) {
            res.status(classified.status).json({ error: classified.message });
            return;
          }
          markModelCooldownIfUnsupported(modelName, classified);
          console.info(`analyzeDocument fallback from ${modelName}:`, classified.status);
        }
      }

      const classified = classifyGeminiError(lastErr);
      res.status(classified.status).json({ error: classified.message });
    } catch (err: any) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  // Server-side AI Image Generation
  app.post('/api/gemini/generate-image', async (req: Request, res: Response) => {
    try {
      const { prompt, aspectRatio, imageSize } = req.body || {};
      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'Image prompt is required' });
        return;
      }

      const ai = createAiClient();

      for (const imgModel of IMAGE_MODELS) {
        try {
          const response = await ai.models.generateContent({
            model: imgModel,
            contents: {
              parts: [
                {
                  text: `${prompt}, high quality, crisp lighting, detailed composition`,
                },
              ],
            },
            config: {
              imageConfig: {
                aspectRatio: aspectRatio || '1:1',
                ...(imageSize ? { imageSize } : {}),
              },
            } as any,
          });

          const parts = response.candidates?.[0]?.content?.parts || [];
          for (const part of parts) {
            if (part.inlineData) {
              res.json({
                imageUrl: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`,
              });
              return;
            }
          }
        } catch (imgErr: any) {
          const classified = classifyGeminiError(imgErr);
          if (classified.stopRetry) {
            res.status(classified.status).json({ error: classified.message });
            return;
          }
          console.info(`Model ${imgModel} image generation unavailable:`, classified.status);
        }
      }

      // Fallback: LLM-synthesized cyberpunk vector illustration SVG
      for (const textModel of TEXT_MODELS) {
        try {
          const svgRes = await ai.models.generateContent({
            model: textModel,
            contents: `Generate a high-tech, futuristic cyber-tech vector illustration SVG for: "${prompt}".
Requirements:
- Deep dark background #050816
- Electric blue #00BFFF and cyan #00E5FF neon strokes and glow
- Subtle purple #7C4DFF accent gradients
- ViewBox "0 0 512 512"
Output ONLY the raw <svg>...</svg> code without markdown formatting or code fences.`,
          });
          const text = svgRes.text || '';
          const match = text.match(/<svg[\s\S]*<\/svg>/i);
          if (match) {
            res.json({
              imageUrl: `data:image/svg+xml;utf8,${encodeURIComponent(match[0])}`,
            });
            return;
          }
        } catch (svgErr: any) {
          const classified = classifyGeminiError(svgErr);
          if (classified.stopRetry) {
            res.status(classified.status).json({ error: classified.message });
            return;
          }
          console.info(`SVG generation via ${textModel} skipped:`, classified.status);
        }
      }

      res.json({ imageUrl: createProceduralCyberSvg(prompt) });
    } catch (err: any) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  // Server-side Image Editing
  app.post('/api/gemini/edit-image', async (req: Request, res: Response) => {
    try {
      const { base64Data, mimeType, prompt, systemInstruction } = req.body || {};
      if (!base64Data || !mimeType || !prompt) {
        res.status(400).json({ error: 'base64Data, mimeType, and prompt are required' });
        return;
      }

      const ai = createAiClient();
      let lastErr: any = null;

      for (const eModel of IMAGE_MODELS) {
        try {
          const response = await ai.models.generateContent({
            model: eModel,
            contents: {
              parts: [
                {
                  inlineData: {
                    data: base64Data,
                    mimeType,
                  },
                },
                { text: prompt },
              ],
            },
            config: systemInstruction ? { systemInstruction } : undefined,
          });

          for (const part of response.candidates?.[0]?.content?.parts || []) {
            if (part.inlineData) {
              res.json({
                imageUrl: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`,
              });
              return;
            }
          }
        } catch (editErr: any) {
          lastErr = editErr;
          const classified = classifyGeminiError(editErr);
          if (classified.stopRetry) {
            res.status(classified.status).json({ error: classified.message });
            return;
          }
          console.info(`Edit image model ${eModel} unavailable:`, classified.status);
        }
      }

      if (lastErr) {
        const classified = classifyGeminiError(lastErr);
        res.status(classified.status).json({ error: classified.message });
        return;
      }

      res.json({ imageUrl: null });
    } catch (err: any) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  // Server-side Video Generation
  app.post('/api/gemini/generate-video', async (req: Request, res: Response) => {
    try {
      const { prompt, aspectRatio } = req.body || {};
      if (!prompt || typeof prompt !== 'string') {
        res.status(400).json({ error: 'Video prompt is required' });
        return;
      }

      const apiKey = getServerApiKey();
      const ai = createAiClient();

      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-lite-generate-preview',
        prompt,
        config: {
          numberOfVideos: 1,
          resolution: '1080p',
          aspectRatio: aspectRatio || '16:9',
        },
      });

      const startedAt = Date.now();
      const MAX_WAIT_MS = 5 * 60 * 1000;
      while (!operation.done) {
        if (Date.now() - startedAt > MAX_WAIT_MS) {
          res.status(504).json({ error: 'Video generation timed out.' });
          return;
        }
        await new Promise((resolve) => setTimeout(resolve, 5000));
        operation = await ai.operations.getVideosOperation({ operation });
      }

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (!downloadLink) {
        res.status(500).json({ error: 'Video generation produced no download URI.' });
        return;
      }

      const sep = downloadLink.includes('?') ? '&' : '?';
      const videoResponse = await fetch(`${downloadLink}${sep}key=${encodeURIComponent(apiKey)}`);
      if (!videoResponse.ok) {
        res.status(videoResponse.status).json({ error: `Failed to fetch generated video (${videoResponse.status})` });
        return;
      }

      const arrayBuf = await videoResponse.arrayBuffer();
      const contentType = videoResponse.headers.get('content-type') || 'video/mp4';
      res.status(200).type(contentType).send(Buffer.from(arrayBuf));
    } catch (err: any) {
      const classified = classifyGeminiError(err);
      res.status(classified.status).json({ error: classified.message });
    }
  });

  // Secured Cloud SQL Workspace Routes (Firebase Auth Bearer token required)
  app.get('/api/db/workspace', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const data = await getUserWorkspaceData(
        uid,
        req.user?.email || '',
        req.user?.name || undefined
      );
      res.json(data);
    } catch (error: any) {
      console.error('Failed to load workspace:', error);
      res.status(500).json({ error: error?.message || 'Failed to load workspace data' });
    }
  });

  app.post('/api/db/sync', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { notes: incomingNotes, tasks: incomingTasks, alarms: incomingAlarms, messages: incomingMessages } =
        req.body || {};
      const result = await syncUserWorkspaceData(
        uid,
        req.user?.email || '',
        {
          notes: Array.isArray(incomingNotes) ? incomingNotes : undefined,
          tasks: Array.isArray(incomingTasks) ? incomingTasks : undefined,
          alarms: Array.isArray(incomingAlarms) ? incomingAlarms : undefined,
          messages: Array.isArray(incomingMessages) ? incomingMessages : undefined,
        },
        req.user?.name || undefined
      );
      res.json(result);
    } catch (error: any) {
      console.error('Failed to sync workspace:', error);
      res.status(500).json({ error: error?.message || 'Failed to sync workspace data' });
    }
  });

  app.delete('/api/db/items', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user?.uid;
      if (!uid) {
        res.status(401).json({ error: 'Unauthorized' });
        return;
      }
      const { type, ids } = req.body || {};
      if (!['notes', 'tasks', 'alarms'].includes(type) || !Array.isArray(ids)) {
        res.status(400).json({ error: 'Invalid type or ids array' });
        return;
      }
      const result = await deleteUserItemsByClientIds(
        uid,
        req.user?.email || '',
        type,
        ids.map((id: unknown) => String(id))
      );
      res.json(result);
    } catch (error: any) {
      console.error('Failed to delete workspace items:', error);
      res.status(500).json({ error: error?.message || 'Failed to delete workspace items' });
    }
  });

  // WhatsApp Business Cloud API (Meta Graph API) & Delivery Verification Store
  interface WhatsAppDeliveryRecord {
    messageId: string;
    recipientWaId: string;
    status: 'accepted' | 'sent' | 'delivered' | 'read' | 'failed';
    acceptedAt: number;
    updatedAt: number;
    errorCode?: number;
    errorMessage?: string;
    source: 'api-response' | 'meta-webhook';
  }
  const whatsappDeliveryStore = new Map<string, WhatsAppDeliveryRecord>();
  const recordWhatsAppDelivery = (entry: WhatsAppDeliveryRecord) => {
    if (whatsappDeliveryStore.size >= 200) {
      const oldestKey = whatsappDeliveryStore.keys().next().value;
      if (oldestKey) whatsappDeliveryStore.delete(oldestKey);
    }
    whatsappDeliveryStore.set(entry.messageId, entry);
  };

  const isPlaceholderSecret = (val: string) => {
    const low = val.toLowerCase();
    return (
      !val ||
      /^(your_|replace_|example|demo|test_|placeholder|todo|changeme|xxx|none|null|undefined|<)/.test(low) ||
      low.includes('your_token') ||
      low.includes('your_access_token') ||
      low.includes('your_phone_number_id')
    );
  };

  const diagnoseWhatsAppCloudEnv = () => {
    const token = (process.env.WHATSAPP_CLOUD_ACCESS_TOKEN || '').trim();
    const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
    const apiVersion = (process.env.WHATSAPP_CLOUD_API_VERSION || 'v22.0').trim() || 'v22.0';
    const webhookConfigured = Boolean((process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '').trim());

    if (!token || !phoneNumberId) {
      return {
        token,
        phoneNumberId,
        apiVersion,
        webhookConfigured,
        cloudApiConfigured: false,
        diagnosticCode: 'missing' as const,
        error:
          'WhatsApp Business Cloud API configured nahi hai. Standard WhatsApp intent use hoga. Automatic background sending ke liye Secrets mein WHATSAPP_CLOUD_ACCESS_TOKEN aur WHATSAPP_PHONE_NUMBER_ID set karein.',
      };
    }

    if (isPlaceholderSecret(token) || isPlaceholderSecret(phoneNumberId)) {
      return {
        token,
        phoneNumberId,
        apiVersion,
        webhookConfigured,
        cloudApiConfigured: false,
        diagnosticCode: 'placeholder' as const,
        error:
          'Secrets mein placeholder WhatsApp Cloud API values mojood hain. Real Meta credentials darj karein — filhaal standard WhatsApp intent use hoga.',
      };
    }

    if (!/^\d{5,25}$/.test(phoneNumberId)) {
      return {
        token,
        phoneNumberId,
        apiVersion,
        webhookConfigured,
        cloudApiConfigured: false,
        diagnosticCode: 'invalid_phone_id' as const,
        error:
          'WHATSAPP_PHONE_NUMBER_ID invalid format mein hai (sirf numeric Meta Phone Number ID honi chahiye). Standard WhatsApp intent fallback active hai.',
      };
    }

    if (token.length < 24 || /\s/.test(token)) {
      return {
        token,
        phoneNumberId,
        apiVersion,
        webhookConfigured,
        cloudApiConfigured: false,
        diagnosticCode: 'invalid_token' as const,
        error:
          'WHATSAPP_CLOUD_ACCESS_TOKEN ka format invalid lag raha hai. Standard WhatsApp intent fallback active hai.',
      };
    }

    return {
      token,
      phoneNumberId,
      apiVersion,
      webhookConfigured,
      cloudApiConfigured: true,
      diagnosticCode: 'valid' as const,
      error: undefined,
    };
  };

  app.get('/api/whatsapp/status', async (req: Request, res: Response) => {
    const env = diagnoseWhatsAppCloudEnv();
    const shouldVerify = String(req.query?.verify || '').toLowerCase() === 'true';

    if (!env.cloudApiConfigured || !shouldVerify) {
      res.json({
        cloudApiConfigured: env.cloudApiConfigured,
        tokenValid: env.cloudApiConfigured ? undefined : false,
        diagnosticCode: env.diagnosticCode,
        apiVersion: env.apiVersion,
        webhookConfigured: env.webhookConfigured,
        verificationError: env.error,
      });
      return;
    }

    try {
      const infoUrl = `https://graph.facebook.com/${encodeURIComponent(env.apiVersion)}/${encodeURIComponent(env.phoneNumberId)}?fields=verified_name,display_phone_number,quality_rating,code_verification_status`;
      const metaRes = await fetch(infoUrl, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${env.token}`,
        },
        signal: AbortSignal.timeout(8000),
      });
      const metaData: any = await metaRes.json().catch(() => ({}));
      if (!metaRes.ok || metaData?.error) {
        res.json({
          cloudApiConfigured: true,
          tokenValid: false,
          diagnosticCode: 'invalid_token',
          apiVersion: env.apiVersion,
          webhookConfigured: env.webhookConfigured,
          verificationError:
            metaData?.error?.message || `Meta Graph API verification failed (${metaRes.status})`,
        });
        return;
      }

      res.json({
        cloudApiConfigured: true,
        tokenValid: true,
        diagnosticCode: 'valid',
        apiVersion: env.apiVersion,
        webhookConfigured: env.webhookConfigured,
        verifiedName: metaData?.verified_name || undefined,
        displayPhoneNumber: metaData?.display_phone_number || undefined,
        qualityRating: metaData?.quality_rating || undefined,
        codeVerificationStatus: metaData?.code_verification_status || undefined,
      });
    } catch (err: any) {
      res.json({
        cloudApiConfigured: true,
        tokenValid: false,
        diagnosticCode: 'network_error',
        apiVersion: env.apiVersion,
        webhookConfigured: env.webhookConfigured,
        verificationError: err?.message || 'Meta Graph API verification timeout.',
      });
    }
  });

  app.post('/api/whatsapp/send', async (req: Request, res: Response) => {
    try {
      const env = diagnoseWhatsAppCloudEnv();
      const { token, phoneNumberId, apiVersion, webhookConfigured } = env;

      if (!env.cloudApiConfigured) {
        res.status(503).json({
          ok: false,
          configured: false,
          diagnosticCode: env.diagnosticCode,
          error: env.error,
        });
        return;
      }

      const rawTo = String(req.body?.to || '').trim();
      const rawMessage = String(req.body?.message || '').trim();

      let cleanDigits = rawTo.replace(/[^\d]/g, '');
      if (rawTo.startsWith('03') && cleanDigits.length === 11) {
        cleanDigits = `92${cleanDigits.slice(1)}`;
      }

      if (!cleanDigits || cleanDigits.length < 7 || cleanDigits.length > 15) {
        res.status(400).json({
          ok: false,
          configured: true,
          error: 'Valid international WhatsApp phone number darkar hai (e.g. +923001234567).',
        });
        return;
      }

      if (!rawMessage || rawMessage.length > 4096) {
        res.status(400).json({
          ok: false,
          configured: true,
          error: 'Message text khali nahi hona chahiye (max 4096 characters).',
        });
        return;
      }

      const graphUrl = `https://graph.facebook.com/${encodeURIComponent(apiVersion)}/${encodeURIComponent(phoneNumberId)}/messages`;
      const metaRes = await fetch(graphUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: cleanDigits,
          type: 'text',
          text: {
            preview_url: false,
            body: rawMessage,
          },
        }),
        signal: AbortSignal.timeout(12000),
      });

      const metaData: any = await metaRes.json().catch(() => ({}));
      const msgEntry = metaData?.messages?.[0];
      const messageId = msgEntry?.id;
      if (!metaRes.ok || !messageId) {
        const metaErr =
          metaData?.error?.message ||
          metaData?.error?.error_user_msg ||
          `WhatsApp Cloud API error (${metaRes.status})`;
        res.status(metaRes.status >= 400 ? metaRes.status : 502).json({
          ok: false,
          configured: true,
          error: metaErr,
        });
        return;
      }

      const recipientWaId = String(metaData?.contacts?.[0]?.wa_id || cleanDigits);
      const messageStatus = String(msgEntry?.message_status || 'accepted');
      const now = Date.now();
      recordWhatsAppDelivery({
        messageId: String(messageId),
        recipientWaId,
        status: 'accepted',
        acceptedAt: now,
        updatedAt: now,
        source: 'api-response',
      });

      res.json({
        ok: true,
        configured: true,
        messageId,
        messageStatus,
        deliveryStatus: 'accepted',
        recipientWaId,
        webhookConfigured,
      });
    } catch (err: any) {
      res.status(500).json({
        ok: false,
        configured: true,
        error: err?.message || 'WhatsApp Cloud API se rabta fail ho gaya.',
      });
    }
  });

  app.get('/api/whatsapp/delivery/:messageId', (req: Request, res: Response) => {
    const messageId = decodeURIComponent(String(req.params.messageId || '')).trim();
    const webhookConfigured = Boolean((process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '').trim());
    const record = messageId ? whatsappDeliveryStore.get(messageId) : undefined;
    if (!record) {
      res.json({
        found: false,
        messageId,
        status: 'unknown',
        webhookConfigured,
      });
      return;
    }
    res.json({
      found: true,
      ...record,
      webhookConfigured,
    });
  });

  app.get('/api/whatsapp/webhook', (req: Request, res: Response) => {
    const verifyToken = (process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN || '').trim();
    const mode = String(req.query?.['hub.mode'] || '');
    const token = String(req.query?.['hub.verify_token'] || '');
    const challenge = String(req.query?.['hub.challenge'] || '');

    if (verifyToken && mode === 'subscribe' && token === verifyToken) {
      res.status(200).type('text/plain').send(challenge);
      return;
    }
    res.sendStatus(403);
  });

  app.post('/api/whatsapp/webhook', (req: any, res: Response) => {
    const appSecret = (process.env.WHATSAPP_APP_SECRET || '').trim();
    if (appSecret) {
      const signature = String(req.headers['x-hub-signature-256'] || '');
      const rawBuf: Buffer | undefined = req.rawBody;
      if (!signature.startsWith('sha256=') || !rawBuf) {
        res.sendStatus(403);
        return;
      }
      const expected =
        'sha256=' + crypto.createHmac('sha256', appSecret).update(rawBuf).digest('hex');
      const sigBuf = Buffer.from(signature);
      const expBuf = Buffer.from(expected);
      if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        res.sendStatus(403);
        return;
      }
    }

    const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        const statuses = Array.isArray(change?.value?.statuses) ? change.value.statuses : [];
        for (const st of statuses) {
          const msgId = String(st?.id || '').trim();
          const rawStatus = String(st?.status || '').toLowerCase();
          if (
            msgId &&
            (rawStatus === 'sent' ||
              rawStatus === 'delivered' ||
              rawStatus === 'read' ||
              rawStatus === 'failed')
          ) {
            const prev = whatsappDeliveryStore.get(msgId);
            const errObj = Array.isArray(st?.errors) ? st.errors[0] : undefined;
            recordWhatsAppDelivery({
              messageId: msgId,
              recipientWaId: String(st?.recipient_id || prev?.recipientWaId || ''),
              status: rawStatus,
              acceptedAt: prev?.acceptedAt || Date.now(),
              updatedAt: Date.now(),
              errorCode: typeof errObj?.code === 'number' ? errObj.code : undefined,
              errorMessage: errObj?.message || errObj?.title || undefined,
              source: 'meta-webhook',
            });
          }
        }
      }
    }
    res.status(200).send('EVENT_RECEIVED');
  });

  // Setup Vite middleware in development or serve static build in production
  let viteServerInstance: Awaited<ReturnType<typeof import('vite')['createServer']>> | null = null;
  if (!IS_PROD) {
    let viteReadyError: unknown = null;
    const viteInitPromise = import('vite')
      .then(({ createServer: createViteServer }) =>
        createViteServer({
          server: { middlewareMode: true, hmr: false, ws: false },
          appType: 'spa',
        })
      )
      .then((vite) => {
        viteServerInstance = vite;
      })
      .catch((err) => {
        viteReadyError = err;
        console.error('Vite dev middleware initialization failed:', err);
      });

    app.use(async (req: Request, res: Response, next) => {
      if (viteServerInstance) {
        viteServerInstance.middlewares(req, res, next);
        return;
      }
      await viteInitPromise;
      if (viteServerInstance) {
        viteServerInstance.middlewares(req, res, next);
        return;
      }
      if (viteReadyError) {
        res.status(500).send('Development bundler failed to initialize');
        return;
      }
      next();
    });
  } else {
    app.use(express.static(DIST_DIR, { maxAge: '1y', immutable: true, index: false }));
    app.get(/.*/, (_req: Request, res: Response) => {
      const indexPath = path.join(DIST_DIR, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Not Found');
      }
    });
  }

  const server = http.createServer(app);
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.requestTimeout = 300000;
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (req, socket, head) => {
    const urlPath = (req.url || '').split('?')[0];
    if (urlPath === '/api/live') {
      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req);
      });
    }
  });

  wss.on('connection', (clientWs: WebSocket) => {
    let session: any = null;
    let isClosed = false;
    let isConnecting = false;

    const sendToClient = (payload: Record<string, any>) => {
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    clientWs.on('message', async (rawData) => {
      let msg: any;
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }

      if (msg.type === 'ping') {
        sendToClient({ type: 'pong', ts: Date.now() });
        return;
      }

      if (msg.type === 'setup' && !session && !isConnecting) {
        isConnecting = true;
        try {
          const ai = createAiClient('v1beta');
          const searchTools: any[] = [];
          const functionDecls: FunctionDeclaration[] = [];
          if (msg.useMaps) {
            searchTools.push({ googleMaps: {} });
          } else {
            if (msg.useSearch) searchTools.push({ googleSearch: {} });
            if (msg.enableAlarmTool) functionDecls.push(SET_ALARM_DECLARATION);
            if (msg.enableReminderTool) functionDecls.push(SET_REMINDER_DECLARATION);
            if (msg.enableThemeTool) functionDecls.push(SET_THEME_DECLARATION);
            if (msg.enableDeviceTool) functionDecls.push(CONTROL_DEVICE_DECLARATION);
          }

          const combinedTools: any[] = [
            ...searchTools,
            ...(functionDecls.length > 0 ? [{ functionDeclarations: functionDecls }] : []),
          ];
          const functionsOnlyTools: any[] =
            functionDecls.length > 0 ? [{ functionDeclarations: functionDecls }] : [];

          let openSent = false;
          const emitOpenOnce = () => {
            if (!openSent && !isClosed) {
              openSent = true;
              sendToClient({ type: 'open' });
            }
          };

          const langSuffix =
            msg.language === 'ur'
              ? ' Speak in warm, crystal-clear Pakistani Urdu with natural feminine grammar ("کرتی ہوں", "سمجھتی ہوں"). When camera frames are visible, answer based directly on what you see.'
              : msg.language === 'en'
              ? ' Speak in warm, natural, crisp English with feminine grace (or match Urdu if the user speaks Urdu). When camera frames are visible, answer directly from what you see.'
              : ' Speak in crisp, warm, natural Pakistani Roman Urdu / Urdu and Pakistani English with clear pronunciation and feminine grammar ("karti hoon", "samajhti hoon"). Keep spoken turns concise (1-3 sentences). When camera frames are visible, describe or help with what you actually see.';

          const connectLive = async (activeTools: any[]) => {
            const liveConfig: Record<string, any> = {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: normalizeFemaleVoiceName(msg.voice) },
                },
              },
              systemInstruction: withPermanentFemalePersona(
                (msg.systemInstruction || 'You are URFI, a helpful caring Pakistani female companion and AI assistant.') +
                  langSuffix
              ),
              inputAudioTranscription: {},
              outputAudioTranscription: {},
            };
            if (activeTools.length > 0) {
              liveConfig.tools = activeTools;
            }

            return ai.live.connect({
              model: 'gemini-4-live',
              config: liveConfig,
              callbacks: {
                onopen: () => {
                  emitOpenOnce();
                },
                onmessage: (message: LiveServerMessage) => {
                  sendToClient({ type: 'live_message', message });
                },
                onerror: (err: any) => {
                  const classified = classifyGeminiError(err);
                  sendToClient({ type: 'error', error: classified.message, status: classified.status });
                  if (clientWs.readyState === WebSocket.OPEN) {
                    clientWs.close();
                  }
                },
                onclose: () => {
                  sendToClient({ type: 'close' });
                  if (clientWs.readyState === WebSocket.OPEN) {
                    clientWs.close();
                  }
                },
              },
            });
          };

          let liveSession: any;
          try {
            liveSession = await connectLive(combinedTools);
          } catch (liveErr: any) {
            const classified = classifyGeminiError(liveErr);
            if (!classified.stopRetry && functionsOnlyTools.length > 0 && combinedTools.length > functionsOnlyTools.length) {
              try {
                console.info('Live connect with combined tools failed, retrying with function tools only:', classified.message);
                liveSession = await connectLive(functionsOnlyTools);
              } catch (fnErr: any) {
                const fnClassified = classifyGeminiError(fnErr);
                if (!fnClassified.stopRetry) {
                  console.info('Live connect with function tools failed, retrying without tools:', fnClassified.message);
                  liveSession = await connectLive([]);
                } else {
                  throw fnErr;
                }
              }
            } else if (!classified.stopRetry && combinedTools.length > 0) {
              console.info('Live connect with tools failed, retrying without tools:', classified.message);
              liveSession = await connectLive([]);
            } else {
              throw liveErr;
            }
          }

          if (isClosed) {
            try {
              liveSession.close();
            } catch {}
            return;
          }
          session = liveSession;
          emitOpenOnce();
        } catch (err: any) {
          const classified = classifyGeminiError(err);
          sendToClient({ type: 'error', error: classified.message, status: classified.status });
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close();
          }
        } finally {
          isConnecting = false;
        }
        return;
      }

      if (!session || isClosed) return;

      if (msg.type === 'audio' && msg.audio?.data) {
        try {
          session.sendRealtimeInput({
            audio: {
              data: msg.audio.data,
              mimeType: msg.audio.mimeType || 'audio/pcm;rate=16000',
            },
          });
        } catch (err) {
          console.warn('Live audio forward warning:', err);
        }
      } else if (msg.type === 'audio_end') {
        try {
          session.sendRealtimeInput({ audioStreamEnd: true });
        } catch (_) {}
      } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
        try {
          session.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: msg.text.trim() }] }],
            turnComplete: true,
          });
        } catch (err) {
          console.warn('Live text forward warning:', err);
        }
      } else if (msg.type === 'video' && msg.video?.data) {
        try {
          session.sendRealtimeInput({
            video: {
              data: msg.video.data,
              mimeType: msg.video.mimeType || 'image/jpeg',
            },
          });
        } catch (err) {
          console.warn('Live video forward warning:', err);
        }
      } else if (msg.type === 'tool_response' && Array.isArray(msg.functionResponses)) {
        try {
          session.sendToolResponse({
            functionResponses: msg.functionResponses,
          });
        } catch (err) {
          console.warn('Live tool response forward warning:', err);
        }
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      if (session) {
        try {
          session.close();
        } catch {}
        session = null;
      }
    });

    clientWs.on('error', () => {
      isClosed = true;
      if (session) {
        try {
          session.close();
        } catch {}
        session = null;
      }
    });
  });

  server.on('error', (err: NodeJS.ErrnoException) => {
    console.error(`HTTP server error on ${HOST}:${PORT}:`, err);
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    console.log(`Urfi Assistant server running on http://${HOST}:${PORT} (${IS_PROD ? 'production' : 'development'})`);
  });

  const shutdown = () => {
    server.close(async () => {
      if (viteServerInstance) {
        try {
          await viteServerInstance.close();
        } catch {}
      }
      process.exit(0);
    });
    server.closeIdleConnections?.();
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
