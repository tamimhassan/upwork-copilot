import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { PrismaClient } from '@prisma/client';
import { authRouter } from './routes/auth';
import { profileRouter } from './routes/profile';
import { draftRouter } from './routes/draft';
import { jobRouter } from './routes/job';
import { flagRouter } from './routes/flags';
import { authMiddleware } from './middleware/auth';
import { rateLimiter } from './middleware/rate-limit';

export const prisma = new PrismaClient();

const app = express();

app.use(helmet());
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(rateLimiter);

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: Date.now() });
});

// Public routes
app.use('/api/auth', authRouter);
app.use('/api/flags', flagRouter);

// Protected routes
app.use('/api/profile', authMiddleware, profileRouter);
app.use('/api/draft', authMiddleware, draftRouter);
app.use('/api/jobs', authMiddleware, jobRouter);

const PORT = parseInt(process.env.PORT ?? '3001', 10);

app.listen(PORT, () => {
  console.log(`[Upwork Copilot API] Running on port ${PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  await prisma.$disconnect();
  process.exit(0);
});
