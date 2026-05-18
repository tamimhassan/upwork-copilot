import { Router, Request, Response } from 'express';
import { prisma } from '../index';

export const flagRouter = Router();

// Public endpoint - extension checks feature flags without auth
flagRouter.get('/', async (_req: Request, res: Response) => {
  try {
    const flags = await prisma.featureFlag.findMany();
    const result: Record<string, boolean> = {};
    for (const flag of flags) {
      result[flag.name] = flag.enabled;
    }

    // Defaults if no flags in DB yet
    const defaults: Record<string, boolean> = {
      scoringEnabled: true,
      alertsEnabled: true,
      draftEnabled: true,
      overlayEnabled: true,
      spamDetectionEnabled: true,
    };

    res.json({ ...defaults, ...result });
  } catch (err) {
    console.error('Feature flags error:', err);
    // Return defaults on error (fail-open for flags)
    res.json({
      scoringEnabled: true,
      alertsEnabled: true,
      draftEnabled: true,
      overlayEnabled: true,
      spamDetectionEnabled: true,
    });
  }
});
