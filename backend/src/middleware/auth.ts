import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../index';

export interface AuthRequest extends Request {
  deviceId?: string;
}

export function authMiddleware(req: AuthRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Missing authorization header' });
    return;
  }

  const token = header.slice(7);
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    res.status(500).json({ error: 'Server misconfigured' });
    return;
  }

  try {
    const payload = jwt.verify(token, secret) as { deviceId: string };
    req.deviceId = payload.deviceId;

    // Update last seen (fire and forget)
    prisma.device.update({
      where: { id: payload.deviceId },
      data: { lastSeen: new Date() },
    }).catch(() => {});

    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}
