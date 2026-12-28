import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { PhuongDatabase } from './db.ts';
import type { Loan, Payment } from '../src/types.ts';

export function createApp(dbPath?: string) {
  const app = express();
  const db = new PhuongDatabase(dbPath);

  app.use(express.json({ limit: '5mb' }));

  app.use((req, res, next) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/health', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ok: true, serverTime: Date.now() });
  });

  app.get('/api/state', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(db.getState());
  });

  app.post('/api/sync', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const body = req.body as { loans?: Loan[]; payments?: Payment[] } | undefined;
    const loans = Array.isArray(body?.loans) ? body.loans : [];
    const payments = Array.isArray(body?.payments) ? body.payments : [];
    const merged = db.mergeState(loans, payments);
    res.json(merged);
  });

  const distDir = path.resolve(process.cwd(), 'dist');
  const distIndex = path.join(distDir, 'index.html');
  if (fs.existsSync(distIndex)) {
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '365d',
        immutable: true,
      })
    );

    app.use(
      express.static(distDir, {
        setHeaders(res, filePath) {
          if (
            filePath.endsWith('sw.js') ||
            filePath.endsWith('manifest.webmanifest') ||
            filePath.endsWith('index.html')
          ) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );

    app.get('{*path}', (req, res, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(distIndex);
    });
  }

  return { app, db };
}

const isMain = import.meta.url === `file://${process.argv[1]}`;
if (isMain) {
  const port = Number(process.env.PORT) || (process.env.NODE_ENV === 'production' ? 3000 : 3001);
  const { app } = createApp(process.env.DB_PATH);
  app.listen(port, '0.0.0.0', () => {
    console.log(`Sổ Phường Ngày server đang chạy tại http://0.0.0.0:${port}`);
  });
}
