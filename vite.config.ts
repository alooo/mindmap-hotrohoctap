import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import {
  processChatRequest,
  processStreamingChatRequest,
  type ChatApiRequest,
} from './netlify/functions/chat.ts';

function localApiChatPlugin(mode: string): Plugin {
  const serverEnv = loadEnv(mode, process.cwd(), '');
  return {
    name: 'mindpath-local-api-chat',
    configureServer(server) {
      server.middlewares.use('/api/chat', (req, res, next) => {
        if (req.method === 'OPTIONS') {
          res.statusCode = 204;
          res.setHeader('Access-Control-Allow-Origin', '*');
          res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
          res.end();
          return;
        }
        if (req.method !== 'POST') {
          next();
          return;
        }

        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', async () => {
          try {
            const rawBody = Buffer.concat(chunks).toString('utf8');
            const parsed = JSON.parse(rawBody || '{}') as ChatApiRequest;
            const mergedEnv = { ...process.env, ...serverEnv };

            if (parsed.stream) {
              const webRes = await processStreamingChatRequest(parsed, mergedEnv);
              res.statusCode = webRes.status;
              webRes.headers.forEach((val, key) => {
                res.setHeader(key, val);
              });
              if (webRes.body) {
                const reader = webRes.body.getReader();
                try {
                  while (true) {
                    const { done, value } = await reader.read();
                    if (done) break;
                    res.write(Buffer.from(value));
                  }
                } finally {
                  reader.releaseLock();
                }
              }
              res.end();
              return;
            }

            const { status, payload } = await processChatRequest(parsed, mergedEnv);
            res.statusCode = status;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify(payload));
          } catch (err) {
            res.statusCode = 400;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Invalid request body',
                status: 400,
              })
            );
          }
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), tailwindcss(), localApiChatPlugin(mode)],
  server: {
    allowedHosts: true,
  },
  build: {
    target: 'es2020',
    sourcemap: false,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) {
            return 'react-vendor';
          }
          if (id.includes('node_modules/@xyflow') || id.includes('node_modules/dagre')) {
            return 'xyflow-vendor';
          }
        },
      },
    },
  },
}));
