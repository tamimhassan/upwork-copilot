import { Router, Response } from 'express';
import { z } from 'zod';
import OpenAI from 'openai';
import { prisma } from '../index';
import { AuthRequest } from '../middleware/auth';

export const draftRouter = Router();

const draftRequestSchema = z.object({
  jobTitle: z.string().max(500),
  jobDescription: z.string().max(10000),
  jobUrl: z.string().url(),
  skills: z.array(z.string()).optional(),
  budget: z.object({
    type: z.enum(['hourly', 'fixed']),
    min: z.number().nullable(),
    max: z.number().nullable(),
  }).optional(),
});

draftRouter.post('/generate', async (req: AuthRequest, res: Response) => {
  const parsed = draftRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid request', details: parsed.error.flatten() });
    return;
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey || apiKey.startsWith('sk-your')) {
    res.status(503).json({ error: 'OpenAI API key not configured' });
    return;
  }

  const { jobTitle, jobDescription, jobUrl, skills, budget } = parsed.data;

  // Fetch user profile for personalization
  let profileContext = '';
  try {
    const profile = await prisma.profile.findUnique({
      where: { deviceId: req.deviceId! },
    });
    if (profile) {
      // We don't decrypt here; the profile data in the draft prompt is optional
      profileContext = 'The freelancer has a saved profile. Personalize the proposal accordingly.';
    }
  } catch { /* non-critical */ }

  const systemPrompt = `You are an expert Upwork proposal writer. Write a compelling, personalized proposal for the given job posting.

Rules:
- Be concise (150-250 words)
- Open with a hook that shows you understood the specific problem
- Mention 1-2 relevant skills or experiences
- Include a concrete next step or question
- Sound human, not templated
- Never use "Dear Hiring Manager" or generic openings
- Never promise unrealistic timelines
${profileContext}`;

  const userPrompt = `Job Title: ${jobTitle}
${budget ? `Budget: ${budget.type === 'hourly' ? `$${budget.min}-$${budget.max}/hr` : `$${budget.max} fixed`}` : ''}
${skills?.length ? `Required Skills: ${skills.join(', ')}` : ''}

Job Description:
${jobDescription.slice(0, 3000)}

Write a proposal for this job.`;

  try {
    const openai = new OpenAI({ apiKey });
    const model = process.env.OPENAI_MODEL ?? 'gpt-4o-mini';

    const completion = await openai.chat.completions.create({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      max_tokens: 500,
      temperature: 0.7,
    });

    const draft = completion.choices[0]?.message?.content ?? '';

    // Save draft to DB
    await prisma.draft.create({
      data: {
        deviceId: req.deviceId!,
        jobUrl,
        jobTitle,
        content: draft,
        model,
      },
    });

    res.json({ draft, model });
  } catch (err: any) {
    console.error('Draft generation error:', err?.message ?? err);
    res.status(500).json({ error: 'Failed to generate draft' });
  }
});

draftRouter.get('/history', async (req: AuthRequest, res: Response) => {
  try {
    const drafts = await prisma.draft.findMany({
      where: { deviceId: req.deviceId! },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    res.json({ drafts });
  } catch (err) {
    console.error('Draft history error:', err);
    res.status(500).json({ error: 'Failed to fetch drafts' });
  }
});
