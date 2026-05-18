import type { ScoredJob } from '@shared/types';
import { DEFAULTS } from '@shared/constants';

export type ScoreTone = 'good' | 'warn' | 'bad';
export type ScoreBadgeLevel = 'high' | 'medium' | 'low';

const WIN_BANDS = {
  high: 70,
  medium: 40,
} as const;

const RISK_BANDS = {
  high: DEFAULTS.SCAM_SCORE_THRESHOLD,
  medium: 35,
} as const;

export function isStrongMatch(job: ScoredJob, threshold: number = DEFAULTS.SCORE_THRESHOLD): boolean {
  return job.winScore >= threshold && !job.isSpam;
}

export function isRiskyJob(job: ScoredJob, threshold: number = DEFAULTS.SCAM_SCORE_THRESHOLD): boolean {
  return job.scamScore >= threshold || job.isSpam;
}

export function getWinTone(score: number): ScoreTone {
  if (score >= WIN_BANDS.high) return 'good';
  if (score >= WIN_BANDS.medium) return 'warn';
  return 'bad';
}

export function getRiskTone(score: number): ScoreTone {
  if (score >= RISK_BANDS.high) return 'bad';
  if (score >= RISK_BANDS.medium) return 'warn';
  return 'good';
}

export function getWinBadgeLevel(score: number): ScoreBadgeLevel {
  if (score >= WIN_BANDS.high) return 'high';
  if (score >= WIN_BANDS.medium) return 'medium';
  return 'low';
}

export function getRiskBadgeLevel(score: number): ScoreBadgeLevel {
  if (score >= RISK_BANDS.high) return 'high';
  if (score >= RISK_BANDS.medium) return 'medium';
  return 'low';
}
