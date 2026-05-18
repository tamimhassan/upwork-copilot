import { Router, Response } from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../index';
import { AuthRequest } from '../middleware/auth';

export const profileRouter = Router();

const ALGORITHM = 'aes-256-gcm';

function getEncryptionKey(): Buffer {
  const hex = process.env.VAULT_ENCRYPTION_KEY;
  if (!hex || hex.length < 32) {
    throw new Error('VAULT_ENCRYPTION_KEY must be set (32+ hex chars)');
  }
  // Derive a 32-byte key from the configured key
  return crypto.createHash('sha256').update(hex).digest();
}

function encrypt(plaintext: string): { encrypted: string; iv: string; authTag: string } {
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  let encrypted = cipher.update(plaintext, 'utf8', 'hex');
  encrypted += cipher.final('hex');
  const authTag = cipher.getAuthTag().toString('hex');

  return { encrypted, iv: iv.toString('hex'), authTag };
}

function decrypt(encrypted: string, ivHex: string, authTagHex: string): string {
  const key = getEncryptionKey();
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  let decrypted = decipher.update(encrypted, 'hex', 'utf8');
  decrypted += decipher.final('utf8');
  return decrypted;
}

const profileSchema = z.object({
  name: z.string().max(100).optional(),
  title: z.string().max(200).optional(),
  skills: z.array(z.string()).optional(),
  hourlyRate: z.number().min(0).optional(),
  overview: z.string().max(5000).optional(),
  portfolioLinks: z.array(z.string().url()).optional(),
});

profileRouter.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const profile = await prisma.profile.findUnique({
      where: { deviceId: req.deviceId! },
    });

    if (!profile) {
      res.json({ profile: null });
      return;
    }

    const decrypted = decrypt(profile.encryptedData, profile.iv, profile.authTag);
    res.json({ profile: JSON.parse(decrypted) });
  } catch (err) {
    console.error('Profile fetch error:', err);
    res.status(500).json({ error: 'Failed to fetch profile' });
  }
});

profileRouter.put('/', async (req: AuthRequest, res: Response) => {
  const parsed = profileSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid profile data', details: parsed.error.flatten() });
    return;
  }

  try {
    const { encrypted, iv, authTag } = encrypt(JSON.stringify(parsed.data));

    await prisma.profile.upsert({
      where: { deviceId: req.deviceId! },
      update: { encryptedData: encrypted, iv, authTag },
      create: {
        deviceId: req.deviceId!,
        encryptedData: encrypted,
        iv,
        authTag,
      },
    });

    res.json({ success: true });
  } catch (err) {
    console.error('Profile save error:', err);
    res.status(500).json({ error: 'Failed to save profile' });
  }
});

profileRouter.delete('/', async (req: AuthRequest, res: Response) => {
  try {
    await prisma.profile.deleteMany({ where: { deviceId: req.deviceId! } });
    res.json({ success: true });
  } catch (err) {
    console.error('Profile delete error:', err);
    res.status(500).json({ error: 'Failed to delete profile' });
  }
});
