import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiProxy } from './server/apiProxy';

const app = express();
const port = Number(process.env.PORT) || 3000;
const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');

app.get('/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'lending-risk-dashboard',
    uptimeSeconds: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use(createApiProxy());
app.use(express.static(dist, { index: false }));
app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));

app.listen(port, '0.0.0.0', () => {
  console.log(`Lending dashboard available at http://localhost:${port}`);
});
