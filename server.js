import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DIST_DIR = path.resolve(__dirname, 'dist');
const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = '0.0.0.0';

let GoogleGenAIClass = null;
try {
  const genaiMod = await import('@google/genai');
  GoogleGenAIClass = genaiMod.GoogleGenAI;
} catch (e) {
  console.warn('Could not pre-import @google/genai in server.ts:', e?.message || e);
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.mp4': 'video/mp4',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.eot': 'application/vnd.ms-fontobject',
  '.otf': 'font/otf',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.map': 'application/json',
};

const FALLBACK_HTML = `<!doctype html>
<html lang="en" class="dark">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Sehar Ilyas — Personal AI Assistant</title>
  <style>
    body { margin: 0; background: #030712; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; text-align: center; }
    .loader { display: flex; flex-direction: column; align-items: center; gap: 16px; }
    .core { width: 48px; height: 48px; border-radius: 50%; background: radial-gradient(circle, #00E5FF 0%, #007799 60%, transparent 100%); animation: pulse 2s infinite ease-in-out; }
    @keyframes pulse { 0%, 100% { transform: scale(0.9); opacity: 0.6; } 50% { transform: scale(1.15); opacity: 1; filter: drop-shadow(0 0 16px #00E5FF); } }
    p { font-size: 13px; font-family: monospace; letter-spacing: 0.2em; color: #94a3b8; margin: 0; }
  </style>
</head>
<body>
  <div class="loader">
    <div class="core"></div>
    <p>INITIALIZING SEHAR ILYAS AI...</p>
  </div>
  <script>setTimeout(function() { window.location.reload(); }, 2000);</script>
</body>
</html>`;

const server = http.createServer((req, res) => {
  // Always respond 200 to Cloud Run / container health check endpoints
  if (
    req.url === '/healthz' || 
    req.url === '/_health' || 
    req.url === '/health' || 
    req.url === '/_ah/health'
  ) {
    res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('OK');
    return;
  }

  // Server-side Text-to-Speech (TTS) synthesis endpoint
  if (req.method === 'POST' && req.url === '/api/tts') {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e6) req.destroy(); // 1MB limit
    });
    req.on('end', async () => {
      try {
        const { text, voice, style } = JSON.parse(body || '{}');
        if (!text || typeof text !== 'string') {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Text string is required for TTS' }));
          return;
        }

        const apiKey = process.env.GEMINI_API_KEY || process.env.API_KEY;
        if (!apiKey) {
          res.writeHead(503, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Server GEMINI_API_KEY is not configured' }));
          return;
        }

        if (!GoogleGenAIClass) {
          const mod = await import('@google/genai');
          GoogleGenAIClass = mod.GoogleGenAI;
        }

        const ai = new GoogleGenAIClass({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build'
            }
          }
        });

        const selectedVoice = voice || 'Kore';
        const response = await ai.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: text.slice(0, 1500),
                  speechMetadata: {
                    style: style || 'A natural, clear, polite female Pakistani Urdu and English assistant tone'
                  }
                }
              ]
            }
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: selectedVoice }
              }
            }
          }
        });

        const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!audioBase64) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'TTS audio synthesis produced no audio data' }));
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          success: true,
          audioBase64,
          mimeType: 'audio/wav',
          voice: selectedVoice
        }));
      } catch (err) {
        console.warn('Server TTS generation error:', err);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err?.message || 'TTS generation failed' }));
      }
    });
    return;
  }

  // Only allow GET and HEAD requests for static assets
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  try {
    const parsedUrl = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    let reqPath = decodeURIComponent(parsedUrl.pathname);

    let filePath = path.join(DIST_DIR, reqPath);

    // Prevent directory traversal
    if (!filePath.startsWith(DIST_DIR)) {
      res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Forbidden');
      return;
    }

    // Check if the requested target is an existing file
    fs.stat(filePath, (err, stats) => {
      let targetFile = filePath;

      if (err || !stats.isFile()) {
        // SPA fallback: serve index.html for navigation routes
        targetFile = path.join(DIST_DIR, 'index.html');
      }

      fs.readFile(targetFile, (readErr, content) => {
        if (readErr) {
          // If index.html is missing on disk during startup/health check, serve FALLBACK_HTML with 200 OK
          res.writeHead(200, { 
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-cache, no-store, must-revalidate'
          });
          res.end(req.method === 'HEAD' ? '' : FALLBACK_HTML);
          return;
        }

        const ext = path.extname(targetFile).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        const headers = {
          'Content-Type': contentType,
        };

        if (ext === '.html') {
          headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
        } else {
          headers['Cache-Control'] = 'public, max-age=31536000, immutable';
        }

        res.writeHead(200, headers);
        if (req.method === 'HEAD') {
          res.end();
        } else {
          res.end(content);
        }
      });
    });
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Internal Server Error');
  }
});

server.on('error', (err) => {
  console.error('Server listen error:', err);
});

server.listen(PORT, HOST, () => {
  console.log(`Sehar Ilyas Assistant production server running on http://${HOST}:${PORT}`);
});

process.on('SIGTERM', () => {
  console.log('Received SIGTERM, closing server...');
  server.close(() => {
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  console.log('Received SIGINT, closing server...');
  server.close(() => {
    process.exit(0);
  });
});

export default server;
