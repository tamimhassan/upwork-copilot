import { describe, expect, it } from 'vitest';
import type { ScoredJob } from '@shared/types';
import { getRiskBadgeLevel, getRiskTone, getWinBadgeLevel, getWinTone, isRiskyJob, isStrongMatch } from './scored-jobs';

function makeScoredJob(overrides: Partial<ScoredJob> = {}): ScoredJob {
  return {
    job: {
      id: 'job-1',
      title: 'Job',
      description: 'Description',
      budget: { min: 10, max: 20, currency: 'USD', type: 'hourly' },
      client: {
        name: 'Client',
        country: 'USA',
        paymentVerified: true,
        totalSpent: 1000,
        hireRate: 50,
        jobsPosted: 5,
        openJobs: 1,
        totalHires: 8,
        totalActive: 1,
        reviewScore: 4.7,
        memberSince: '2023-01-01',
      },
      skills: ['React'],
      category: 'Web Dev',
      postedAt: new Date().toISOString(),
      proposalCount: 5,
      jobType: 'hourly',
      experienceLevel: 'intermediate',
      projectLength: '1 to 3 months',
      inviteOnly: false,
      url: 'https://www.upwork.com/jobs/~job-1',
      extractedAt: Date.now(),
    },
    score: 72,
    winScore: 72,
    scamScore: 20,
    scoreBreakdown: {
      budgetFit: 10,
      skillsMatch: 10,
      clientQuality: 10,
      experienceFit: 10,
      descriptionQuality: 10,
      competition: 10,
      recency: 10,
      inviteBonus: 2,
      total: 72,
    },
    winScoreBreakdown: {
      budgetFit: 10,
      skillsMatch: 10,
      clientQuality: 10,
      experienceFit: 10,
      descriptionQuality: 10,
      competition: 10,
      recency: 10,
      inviteBonus: 2,
      total: 72,
    },
    scamBreakdown: {
      paymentVerificationRisk: 0,
      spendRisk: 0,
      jobsPostedRisk: 0,
      hireRateRisk: 0,
      openJobsRisk: 0,
      totalHiresRisk: 0,
      totalActiveRisk: 0,
      contentFlagsRisk: 20,
      total: 20,
    },
    spamFlags: [],
    isSpam: false,
    ...overrides,
  };
}

describe('scored-jobs helpers', () => {
  it('identifies strong matches and risky jobs from shared thresholds', () => {
    expect(isStrongMatch(makeScoredJob({ winScore: 60 }))).toBe(true);
    expect(isStrongMatch(makeScoredJob({ winScore: 59 }))).toBe(false);
    expect(isRiskyJob(makeScoredJob({ scamScore: 65 }))).toBe(true);
    expect(isRiskyJob(makeScoredJob({ isSpam: true, scamScore: 10 }))).toBe(true);
  });

  it('maps score tones and badge levels consistently', () => {
    expect(getWinTone(75)).toBe('good');
    expect(getWinTone(55)).toBe('warn');
    expect(getWinTone(25)).toBe('bad');
    expect(getWinBadgeLevel(75)).toBe('high');
    expect(getWinBadgeLevel(55)).toBe('medium');
    expect(getWinBadgeLevel(25)).toBe('low');

    expect(getRiskTone(70)).toBe('bad');
    expect(getRiskTone(50)).toBe('warn');
    expect(getRiskTone(20)).toBe('good');
    expect(getRiskBadgeLevel(70)).toBe('high');
    expect(getRiskBadgeLevel(50)).toBe('medium');
    expect(getRiskBadgeLevel(20)).toBe('low');
  });
});