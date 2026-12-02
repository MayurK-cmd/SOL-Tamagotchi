import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import { config } from './config.js';
import { healthRouter } from './routes/health.js';

const app = express();

app.use(helmet());
app.use(cors({ origin: config.clientOrigin, credentials: true }));
app.use(express.json());
app.use(rateLimit({ windowMs: 60_000, limit: 120 }));

app.use('/api', healthRouter);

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
    console.warn('MONGODB_URI not set - running without database');
  }
  app.listen(config.port, () => {
    console.log(`Server listening on http://localhost:${config.port}`);
  });
}

start();
