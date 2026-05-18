import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { AuthRequest } from '../middleware/auth';

export const jobRouter = Router();

const spamFlagSchema = z.object({
  rule: z.string().optional(),
  type: z.string().optional(),
  reason: z.string(),
  severity: z.enum(['low', 'medium', 'high']),
}).refine((flag) => Boolean(flag.rule || flag.type), {
  message: 'Spam flags require rule or type',
});

const storeJobSchema = z.object({
  upworkJobId: z.string(),
  title: z.string().max(500),
  url: z.string().url(),
  score: z.number().int().min(0).max(100),
  winScore: z.number().int().min(0).max(100).optional(),
  scamScore: z.number().int().min(0).max(100).optional(),
  isSpam: z.boolean(),
  spamFlags: z.array(spamFlagSchema),
  scoreBreakdown: z.record(z.unknown()),
  winScoreBreakdown: z.record(z.unknown()).optional(),
  scamBreakdown: z.record(z.unknown()).optional(),
  jobData: z.record(z.unknown()),
});

const storeJobsSchema = z.object({
  jobs: z.array(storeJobSchema).max(50),
});

jobRouter.post('/store', async (req: AuthRequest, res: Response) => {
  const parsed = storeJobsSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid job data', details: parsed.error.flatten() });
    return;
  }

  try {
    const results = await Promise.allSettled(
      parsed.data.jobs.map((job) => {
        const score = job.winScore ?? job.score;
        const spamFlags = job.spamFlags.map((flag) => ({
          rule: flag.rule ?? flag.type ?? 'unknown',
          reason: flag.reason,
          severity: flag.severity,
        }));
        const scoreBreakdown = {
          ...(job.winScoreBreakdown ?? job.scoreBreakdown),
          scamBreakdown: job.scamBreakdown ?? null,
          scamScore: job.scamScore ?? (job.isSpam ? 100 : 0),
        };
        const jobData = {
          ...job.jobData,
          score,
          winScore: score,
          scamScore: job.scamScore ?? (job.isSpam ? 100 : 0),
          scoreBreakdown: job.winScoreBreakdown ?? job.scoreBreakdown,
          winScoreBreakdown: job.winScoreBreakdown ?? job.scoreBreakdown,
          scamBreakdown: job.scamBreakdown ?? null,
        };

        return (
        prisma.scoredJob.upsert({
          where: {
            deviceId_upworkJobId: {
              deviceId: req.deviceId!,
              upworkJobId: job.upworkJobId,
            },
          },
          update: {
            score,
            isSpam: job.isSpam,
            spamFlags: spamFlags as any,
            scoreBreakdown: scoreBreakdown as any,
            jobData: jobData as any,
          },
          create: {
            deviceId: req.deviceId!,
            upworkJobId: job.upworkJobId,
            title: job.title,
            url: job.url,
            score,
            isSpam: job.isSpam,
            spamFlags: spamFlags as any,
            scoreBreakdown: scoreBreakdown as any,
            jobData: jobData as any,
          },
        })
        );
      })
    );

    const stored = results.filter((r) => r.status === 'fulfilled').length;
    res.json({ stored, total: parsed.data.jobs.length });
  } catch (err) {
    console.error('Job store error:', err);
    res.status(500).json({ error: 'Failed to store jobs' });
  }
});

jobRouter.get('/history', async (req: AuthRequest, res: Response) => {
  const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);
  const offset = parseInt(req.query.offset as string) || 0;

  try {
    const [jobs, total] = await Promise.all([
      prisma.scoredJob.findMany({
        where: { deviceId: req.deviceId! },
        orderBy: { scoredAt: 'desc' },
        take: limit,
        skip: offset,
      }),
      prisma.scoredJob.count({ where: { deviceId: req.deviceId! } }),
    ]);

    res.json({ jobs, total, limit, offset });
  } catch (err) {
    console.error('Job history error:', err);
    res.status(500).json({ error: 'Failed to fetch job history' });
  }
});

jobRouter.get('/stats', async (req: AuthRequest, res: Response) => {
  try {
    const [total, spam, avgScore] = await Promise.all([
      prisma.scoredJob.count({ where: { deviceId: req.deviceId! } }),
      prisma.scoredJob.count({ where: { deviceId: req.deviceId!, isSpam: true } }),
      prisma.scoredJob.aggregate({
        where: { deviceId: req.deviceId! },
        _avg: { score: true },
      }),
    ]);

    res.json({
      total,
      spam,
      clean: total - spam,
      averageScore: Math.round(avgScore._avg.score ?? 0),
    });
  } catch (err) {
    console.error('Job stats error:', err);
    res.status(500).json({ error: 'Failed to fetch stats' });
  }
});
