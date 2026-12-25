import {defineConfig} from 'vite';

// `/api/platform` proxies directly to loka-platform (FastAPI people search, Nostr E2EE events,
// and real-time SSE incoming call signaling) with the `/api/platform` prefix stripped.
// `/api/twin` goes to the twin backend with the prefix stripped.
// Everything else under `/api` still belongs to the account/points backend.
const PLATFORM = process.env.PLATFORM_ORIGIN || 'http://127.0.0.1:8000';
const TWIN = process.env.TWIN_ORIGIN || 'http://127.0.0.1:8781';
const API = process.env.API_ORIGIN || 'http://127.0.0.1:8780';

// The twin's credential is attached here rather than handed to the page: it is a shared secret
// that reads any twin, so a browser holding it is a browser that can be asked for it. The same
// substitution belongs in whatever proxies /api/twin in a deployment.
const TWIN_TOKEN = process.env.TWIN_TOKEN || '';

export default defineConfig({
  server: {
    proxy: {
      '/api/platform': {
        target: PLATFORM,
        changeOrigin: true,
        ws: true,
        rewrite: p => p.replace(/^\/api\/platform/, ''),
      },
      '/portraits': {
        target: PLATFORM,
        changeOrigin: true,
      },
      '/api/twin': {
        target: TWIN,
        changeOrigin: true,
        rewrite: p => p.replace(/^\/api\/twin/, ''),
        configure: proxy => {
          proxy.on('proxyReq', req => {
            if (TWIN_TOKEN) req.setHeader('authorization', `Bearer ${TWIN_TOKEN}`);
          });
        },
      },
      '/api': API,
    },
  },
});
