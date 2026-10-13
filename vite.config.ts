import path from 'path';
import { defineConfig, loadEnv, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

/**
 * Custom safety plugin to gracefully handle Vite HMR in cloud iframe / reverse proxy environments
 * where WebSocket connection is disabled or blocked.
 */
function safeHmrPlugin(): Plugin {
  return {
    name: 'safe-hmr-plugin',
    enforce: 'pre',
    transformIndexHtml: {
      order: 'pre',
      handler() {
        return [
          {
            tag: 'script',
            attrs: { type: 'text/javascript' },
            children: `
              (function() {
                var isIgnored = function(msg) {
                  if (!msg) return false;
                  var str = typeof msg === 'string' ? msg : (msg.message || String(msg));
                  return str.indexOf('send was called before connect') !== -1 ||
                         str.indexOf('failed to connect to websocket') !== -1 ||
                         str.indexOf('[vite] connect') !== -1;
                };
                var origErr = console.error;
                console.error = function() {
                  for (var i = 0; i < arguments.length; i++) {
                    if (isIgnored(arguments[i])) return;
                  }
                  return origErr.apply(console, arguments);
                };
                var origWarn = console.warn;
                console.warn = function() {
                  for (var i = 0; i < arguments.length; i++) {
                    if (isIgnored(arguments[i])) return;
                  }
                  return origWarn.apply(console, arguments);
                };
                window.addEventListener('unhandledrejection', function(event) {
                  if (event && event.reason && isIgnored(event.reason)) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                  }
                });
                window.addEventListener('error', function(event) {
                  if (event && (isIgnored(event.message) || isIgnored(event.error))) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                  }
                });
              })();
            `,
            injectTo: 'head-prepend',
          },
        ];
      },
    },
    configureServer(server) {
      const patchHot = (hot: any) => {
        if (!hot || hot.__patched) return;
        hot.__patched = true;
        const originalSend = hot.send;
        hot.send = function (...args: any[]) {
          try {
            const res = originalSend.apply(this, args);
            if (res && typeof res.catch === 'function') {
              return res.catch((err: any) => {
                if (err && String(err.message || err).includes('send was called before connect')) {
                  return;
                }
                throw err;
              });
            }
            return res;
          } catch (err: any) {
            if (err && String(err.message || err).includes('send was called before connect')) {
              return;
            }
            throw err;
          }
        };
      };

      if (server.hot) patchHot(server.hot);
      if ((server as any).environments) {
        for (const env of Object.values((server as any).environments)) {
          if ((env as any)?.hot) patchHot((env as any).hot);
        }
      }
    },
    hotUpdate() {
      if ((this as any).environment?.hot) {
        const hot = (this as any).environment.hot;
        if (!hot.__patched) {
          hot.__patched = true;
          const originalSend = hot.send;
          hot.send = function (...args: any[]) {
            try {
              const res = originalSend.apply(this, args);
              if (res && typeof res.catch === 'function') {
                return res.catch((err: any) => {
                  if (err && String(err.message || err).includes('send was called before connect')) {
                    return;
                  }
                  throw err;
                });
              }
              return res;
            } catch (err: any) {
              if (err && String(err.message || err).includes('send was called before connect')) {
                return;
              }
              throw err;
            }
          };
        }
      }
    },
  };
}

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    const apiKey = env.GEMINI_API_KEY || env.API_KEY || process.env.GEMINI_API_KEY || process.env.API_KEY || '';
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [safeHmrPlugin(), react(), tailwindcss()],
      define: {
        'process.env.API_KEY': JSON.stringify(apiKey),
        'process.env.GEMINI_API_KEY': JSON.stringify(apiKey)
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
