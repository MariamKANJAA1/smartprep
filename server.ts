/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Server entry point: API (server/app.ts) + Vite dev middleware or the built SPA.
 */

import express, { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { createApp, createGeminiClient } from './server/app';

dotenv.config({ quiet: true });

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.argv.includes('--production') || process.env.NODE_ENV === 'production';
if (IS_PRODUCTION) process.env.NODE_ENV = 'production';

async function startServer() {
  const app = createApp({ aiClient: createGeminiClient(process.env.GEMINI_API_KEY) });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, process.env.DIST_DIR || 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[SmartPrep AI] Serveur démarré sur http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[SmartPrep AI] Échec du démarrage du serveur:', err);
  process.exit(1);
});
