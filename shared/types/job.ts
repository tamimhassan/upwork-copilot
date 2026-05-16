export interface JobData {
  id: string;
  title: string;
  description: string;
  budget: BudgetInfo;
  client: ClientInfo;
  skills: string[];
  category: string;
  postedAt: string;
  proposalCount: number;
  jobType: 'fixed' | 'hourly';
  experienceLevel: 'entry' | 'intermediate' | 'expert';
  projectLength: string;
  inviteOnly: boolean;
  url: string;
  extractedAt: number;
}

export interface BudgetInfo {
  min: number | null;
  max: number | null;
  currency: string;
  type: 'fixed' | 'hourly';
}

export interface ClientInfo {
  name: string;
  country: string;
  paymentVerified: boolean;
  totalSpent: number;
  hireRate: number;
  jobsPosted: number;
  openJobs: number;
  totalHires: number;
  totalActive: number;
  reviewScore: number | null;
  memberSince: string | null;
}

export interface ScoredJob {
  job: JobData;
  // Backward-compatible alias for winScore.
  score: number;
  winScore: number;
  scamScore: number;
  // Backward-compatible alias for winScoreBreakdown.
  scoreBreakdown: ScoreBreakdown;
  winScoreBreakdown: WinScoreBreakdown;
  scamBreakdown: ScamScoreBreakdown;
  spamFlags: SpamFlag[];
  isSpam: boolean;
}

export interface WinScoreBreakdown {
  budgetFit: number;
  skillsMatch: number;
  clientQuality: number;
  experienceFit: number;
  descriptionQuality: number;
  competition: number;
  recency: number;
  inviteBonus: number;
  total: number;
}

export interface ScamScoreBreakdown {
  paymentVerificationRisk: number;
  spendRisk: number;
  jobsPostedRisk: number;
  hireRateRisk: number;
  openJobsRisk: number;
  totalHiresRisk: number;
  totalActiveRisk: number;
  contentFlagsRisk: number;
  total: number;
}

export type ScoreBreakdown = WinScoreBreakdown;

export interface SpamFlag {
  rule: string;
  reason: string;
  severity: 'low' | 'medium' | 'high';
}
