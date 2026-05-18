import { Router, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../index';

export const authRouter = Router();

const registerSchema = z.object({
  deviceToken: z.string().uuid(),
});

authRouter.post('/register', async (req: Request, res: Response) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid device token' });
    return;
  }

  const { deviceToken } = parsed.data;
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    res.status(500).json({ error: 'Server misconfigured' });
    return;
  }

  try {
    // Upsert device
    const device = await prisma.device.upsert({
      where: { deviceToken },
      update: { lastSeen: new Date() },
      create: { deviceToken },
    });

    const expiresIn = parseInt(process.env.JWT_EXPIRY_SECONDS ?? '86400', 10);
    const token = jwt.sign(
      { deviceId: device.id },
      secret,
      { expiresIn }
    );

    res.json({ token, deviceId: device.id });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Registration failed' });
  }
});

authRouter.post('/refresh', async (req: Request, res: Response) => {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing token' });
    return;
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    res.status(500).json({ error: 'Server misconfigured' });
    return;
  }

  try {
    const payload = jwt.verify(header.slice(7), secret, { ignoreExpiration: true }) as { deviceId: string };

    // Verify device still exists
    const device = await prisma.device.findUnique({ where: { id: payload.deviceId } });
    if (!device) {
      res.status(401).json({ error: 'Device not found' });
      return;
    }

    const expiresIn = parseInt(process.env.JWT_EXPIRY_SECONDS ?? '86400', 10);
    const token = jwt.sign(
      { deviceId: device.id },
      secret,
      { expiresIn }
    );

    res.json({ token });
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
});
