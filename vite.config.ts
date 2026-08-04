import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'node:path';
import { createApiProxy } from './server/apiProxy';

const apiProxyPlugin = (options: { morphoApiUrl?: string; morphoApiKey?: string }) => ({
  name: 'local-api-proxy',
  configureServer(server: { middlewares: { use: (handler: ReturnType<typeof createApiProxy>) => void } }) {
    server.middlewares.use(createApiProxy(options));
  },
  configurePreviewServer(server: { middlewares: { use: (handler: ReturnType<typeof createApiProxy>) => void } }) {
    server.middlewares.use(createApiProxy(options));
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [
      apiProxyPlugin({
        morphoApiUrl: env.MORPHO_API_URL,
        morphoApiKey: env.MORPHO_API_KEY,
      }),
      react(),
      tailwindcss(),
    ],
    resolve: {
      alias: { '@': path.resolve(__dirname, '.') },
    },
    server: {
      port: 3000,
      host: '0.0.0.0',
    },
  };
});
