import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import cron from 'node-cron';
import { config } from './config.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './routes/auth.js';
import { meRouter } from './routes/me.js';
import { petsRouter } from './routes/pets.js';
import { tokensRouter } from './routes/tokens.js';
import { demoRouter } from './routes/demo.js';
import { pushRouter } from './routes/push.js';
import { duelsRouter } from './routes/duels.js';
import { refreshPets } from './jobs/refreshPets.js';
import { startGameLoop } from './jobs/gameLoop.js';
import { startDepositPoller } from './jobs/depositPoller.js';
import { attachWs } from './ws.js';
import http from 'node:http';

const app = express();

app.use(helmet());
app.use(cors({ origin: config.clientOrigin, credentials: true }));
app.use(express.json());
app.use(cookieParser());
app.use(rateLimit({ windowMs: 60_000, limit: 120 }));

app.use('/api', healthRouter);
app.use('/api', authRouter);
app.use('/api', meRouter);
app.use('/api', petsRouter);
app.use('/api', tokensRouter);
app.use('/api', demoRouter);
app.use('/api', pushRouter);
app.use('/api', duelsRouter);

// 404 for unknown API paths.
app.use((req, res) => res.status(404).json({ error: 'Not found' }));

app.use((err, req, res, next) => {
  // Never leak stack traces.
  console.error(err);
  res.status(500).json({ error: 'Something went wrong' });
});

async function start() {
  if (config.mongoUri) {
    await mongoose.connect(config.mongoUri);
    console.log('MongoDB connected');
  } else {
    // Dev fallback: in-memory MongoDB (no Atlas URI yet). Data is lost on restart.
    const { default: { MongoMemoryServer } } = await import('mongodb-memory-server');
    const mem = await MongoMemoryServer.create();
    await mongoose.connect(mem.getUri('cryptotama'));
    console.log('MongoDB (in-memory dev) connected');
  }
  const server = http.createServer(app);
  attachWs(server); // WebSocket push on /ws, JWT cookie auth on upgrade
  server.listen(config.port, () => {
    console.log(`Server listening on http://localhost:${config.port}`);
  });

  // The 5s game tick + market fetchers.
  startGameLoop();
  startDepositPoller();

  // Slow cron: snapshot history + petEngine health/death rules.
  cron.schedule(config.refreshCron, async () => {
    try {
      const out = await refreshPets();
      console.log('refreshPets:', JSON.stringify(out));
    } catch (e) {
      console.error('refreshPets failed:', e.message);
    }
  });
}

start();
