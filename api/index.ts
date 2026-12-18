import 'dotenv/config';
import express from 'express';
import { createApiRouter } from '../src/server/routes.ts';
import { ensureSeeded } from '../src/server/seedData.ts';

const app = express();

app.set('trust proxy', 1);
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

app.use('/api', async (_req, res, next) => {
  try {
    await ensureSeeded();
    next();
  } catch (err) {
    console.error('Database seed/connection error:', err);
    res.status(503).json({
      error: 'Layanan database belum siap. Silakan periksa konfigurasi environment PostgreSQL.',
    });
  }
});

app.use('/api', createApiRouter());

export default app;
