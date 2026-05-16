import { describe, expect, it } from 'vitest';
import type { JobData, SpamFlag } from '@shared/types';
import { SCAM_SCORE_WEIGHTS } from '@shared/constants';
import { scoreJob } from './engine';
import { DEFAULT_SCORING_PROFILE } from './profile';

function makeJob(overrides: Partial<JobData> = {}, clientOverrides: Partial<JobData['client']> = {}): JobData {
  return {
    id: 'job-1',
    title: 'React Dashboard Build',
    description: 'Build a React and Next.js dashboard with clear requirements and delivery milestones.',
    budget: {
      min: 15,
      max: 25,
      currency: 'USD',
      type: 'hourly',
    },
    client: {
      name: 'Client',
      country: 'USA',
      paymentVerified: true,
      totalSpent: 25000,
      hireRate: 65,
      jobsPosted: 12,
      openJobs: 1,
      totalHires: 15,
      totalActive: 2,
      reviewScore: 4.8,
      memberSince: '2022-01-01',
      ...clientOverrides,
    },
    skills: ['React', 'Next.js', 'TypeScript'],
    category: 'Web Development',
    postedAt: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    proposalCount: 8,
    jobType: 'hourly',
    experienceLevel: 'intermediate',
    projectLength: '1 to 3 months',
    inviteOnly: false,
    url: 'https://www.upwork.com/jobs/~job-1',
    extractedAt: Date.now(),
    ...overrides,
  };
}

describe('scoreJob', () => {
  it('rewards trusted clients and penalizes risky clients using the same job shell', () => {
    const trusted = scoreJob(
      makeJob(),
      DEFAULT_SCORING_PROFILE.skills,
      [],
      DEFAULT_SCORING_PROFILE,
    );

    const risky = scoreJob(
      makeJob({}, {
        paymentVerified: false,
        totalSpent: 0,
        hireRate: 5,
        jobsPosted: 6,
        openJobs: 9,
        totalHires: 0,
        totalActive: 0,
        reviewScore: null,
      }),
      DEFAULT_SCORING_PROFILE.skills,
      [],
      DEFAULT_SCORING_PROFILE,
    );

    expect(trusted.winScoreBreakdown.clientQuality).toBeGreaterThan(risky.winScoreBreakdown.clientQuality);
    expect(trusted.scamScore).toBeLessThan(risky.scamScore);
    expect(risky.scamBreakdown.paymentVerificationRisk).toBe(SCAM_SCORE_WEIGHTS.PAYMENT_VERIFICATION);
    expect(risky.scamBreakdown.hireRateRisk).toBe(SCAM_SCORE_WEIGHTS.HIRE_RATE);
  });

  it('marks explicit high-severity flags as spam and adds content flag risk', () => {
    const spamFlags: SpamFlag[] = [
      {
        rule: 'direct-contact-info',
        reason: 'Contains off-platform contact details',
        severity: 'high',
      },
    ];

    const scored = scoreJob(
      makeJob(),
      DEFAULT_SCORING_PROFILE.skills,
      spamFlags,
      DEFAULT_SCORING_PROFILE,
    );

    expect(scored.isSpam).toBe(true);
    expect(scored.scamBreakdown.contentFlagsRisk).toBeGreaterThan(0);
  });
});
