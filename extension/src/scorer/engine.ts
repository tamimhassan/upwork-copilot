import type { JobData, ScoredJob, WinScoreBreakdown, ScamScoreBreakdown, SpamFlag } from '@shared/types';
import { DEFAULTS, SCORE_WEIGHTS, SCAM_SCORE_WEIGHTS, SPAM_THRESHOLDS } from '@shared/constants';
import { isExplicitSpam } from './spam';
import { mergeScoringProfile } from './profile';
import type { ScoringProfile } from './profile';

type ThresholdBand = readonly [number, number];
type ConditionalThresholdBand<T> = readonly [number, number, (context: T) => boolean];

const CLIENT_QUALITY_PAYMENT_VERIFIED_SCORE = 0.25;

const CLIENT_QUALITY_SPEND_BANDS: ReadonlyArray<ThresholdBand> = [
  [50000, 0.25],
  [10000, 0.2],
  [1000, 0.12],
  [1, 0.06],
];

const CLIENT_QUALITY_HIRE_RATE_BANDS: ReadonlyArray<ThresholdBand> = [
  [70, 0.3],
  [50, 0.22],
  [30, 0.12],
  [10, 0.05],
];

const CLIENT_QUALITY_REVIEW_SCORE_BANDS: ReadonlyArray<ThresholdBand> = [
  [4.5, 0.2],
  [4.0, 0.14],
  [3.0, 0.08],
];

const HIRE_RATE_RISK_BANDS: ReadonlyArray<ConditionalThresholdBand<JobData>> = [
  [60, 0, () => true],
  [40, 0.25, () => true],
  [20, 0.55, () => true],
  [0, 1, (job) => job.client.jobsPosted >= 5],
  [0, 0.8, (job) => job.client.jobsPosted >= 2],
  [0, 0.45, () => true],
];

const OPEN_JOBS_RISK_RULES: ReadonlyArray<(job: JobData, max: number) => number | null> = [
  (job) => job.client.openJobs <= SPAM_THRESHOLDS.SAFE_OPEN_JOBS_MAX ? 0 : null,
  (job, max) => job.client.openJobs <= 4 ? Math.round(max * 0.35) : null,
  (job, max) => job.client.totalSpent >= 10000 && job.client.hireRate >= 50 ? Math.round(max * 0.45) : null,
  (job, max) => job.client.openJobs <= 8 ? Math.round(max * 0.75) : null,
];

const CONTENT_FLAG_RISK_RULES: ReadonlyArray<(job: JobData, spamFlags: SpamFlag[], max: number) => number> = [
  (_job, spamFlags, max) => {
    if (spamFlags.some((flag) => flag.severity === 'high')) return max * 0.65;
    if (spamFlags.some((flag) => flag.severity === 'medium')) return max * 0.4;
    if (spamFlags.length > 0) return max * 0.2;
    return 0;
  },
  (job, _spamFlags, max) => (!job.client.paymentVerified && job.client.totalSpent === 0 && job.client.openJobs > SPAM_THRESHOLDS.SAFE_OPEN_JOBS_MAX ? max * 0.25 : 0),
  (job, _spamFlags, max) => (job.client.jobsPosted >= 4 && job.client.hireRate < 15 && job.client.openJobs > SPAM_THRESHOLDS.SAFE_OPEN_JOBS_MAX ? max * 0.2 : 0),
  (job, _spamFlags, max) => (isSuspiciouslyHighBudget(job) && job.description.length < 160 ? max * 0.2 : 0),
];

const CLIENT_QUALITY_TOTAL_HIRES_BANDS: ReadonlyArray<ThresholdBand> = [
  [20, 0.15],
  [10, 0.12],
  [3, 0.08],
  [1, 0.04],
];

const TOTAL_HIRES_RISK_BANDS: ReadonlyArray<ThresholdBand> = [
  [10, 0],
  [3, 0.25],
  [1, 0.55],
];

const TOTAL_ACTIVE_RISK_BANDS: ReadonlyArray<ThresholdBand> = [
  [1, 0],
  [3, 0.3],
  [6, 0.6],
  [10, 0.85],
];

// Skill synonym groups — maps related skills so "React" matches "React.js", etc.
const SKILL_SYNONYMS: Record<string, string[]> = {
  react: ['react.js', 'reactjs', 'react js'],
  'react.js': ['react', 'reactjs', 'react js'],
  node: ['node.js', 'nodejs', 'node js'],
  'node.js': ['node', 'nodejs', 'node js'],
  javascript: ['js', 'ecmascript', 'es6', 'es2015'],
  typescript: ['ts'],
  python: ['python3', 'python 3'],
  postgresql: ['postgres', 'psql'],
  mongodb: ['mongo'],
  'next.js': ['nextjs', 'next'],
  vue: ['vue.js', 'vuejs'],
  angular: ['angularjs', 'angular.js'],
  aws: ['amazon web services'],
  gcp: ['google cloud', 'google cloud platform'],
  css: ['css3', 'cascading style sheets'],
  html: ['html5'],
  graphql: ['graph ql'],
  docker: ['containerization'],
  kubernetes: ['k8s'],
  figma: ['figma design'],
  tailwind: ['tailwindcss', 'tailwind css'],
  express: ['express.js', 'expressjs'],
  openai: ['gpt', 'chatgpt', 'gpt-4', 'gpt-5', 'llm'],
  llm: ['large language model', 'gpt', 'openai'],
  automation: ['workflow automation', 'process automation'],
  'chrome extension': ['browser extension', 'extension development'],
  'browser extension': ['chrome extension', 'extension development'],
  supabase: ['postgres backend', 'supabase auth'],
  firebase: ['firestore', 'firebase auth'],
  prisma: ['orm', 'prisma orm'],
  playwright: ['browser automation', 'e2e testing'],
  puppeteer: ['browser automation'],
  nestjs: ['nest.js', 'nest js', 'nest'],
  'nest.js': ['nestjs', 'nest js'],
  'react native': ['react-native', 'reactnative', 'rn mobile'],
  'react-native': ['react native', 'reactnative'],
  expo: ['expo.io', 'expo sdk', 'expo go'],
  'expo.io': ['expo', 'expo sdk'],
};

export function scoreJob(
  job: JobData,
  userSkills: string[],
  spamFlags: SpamFlag[],
  profile?: Partial<ScoringProfile>,
): ScoredJob {
  const fullProfile = mergeScoringProfile(profile, userSkills);
  const winScoreBreakdown = computeWinBreakdown(job, fullProfile);
  const scamBreakdown = computeScamBreakdown(job, spamFlags);
  const winScore = winScoreBreakdown.total;
  const scamScore = scamBreakdown.total;

  return {
    job,
    score: winScore,
    winScore,
    scamScore,
    scoreBreakdown: winScoreBreakdown,
    winScoreBreakdown,
    scamBreakdown,
    spamFlags,
    isSpam: isExplicitSpam(spamFlags),
  };
}

function computeWinBreakdown(job: JobData, profile: ScoringProfile): WinScoreBreakdown {
  const profileTerms = buildProfileTerms(profile);
  const budgetFit = scoreBudgetFit(job, profile);
  const skillsMatch = scoreSkillsMatch(job, profile.skills, profileTerms);
  const clientQuality = scoreClientQuality(job);
  const experienceFit = scoreExperienceFit(job.experienceLevel, profile.experienceLevel);
  const descriptionQuality = scoreDescription(job, profileTerms);
  const competition = scoreCompetition(job.proposalCount);
  const recency = scoreRecency(job.postedAt);
  const inviteBonus = job.inviteOnly ? SCORE_WEIGHTS.INVITE_BONUS : 0;

  const total = Math.min(100, Math.round(
    budgetFit + skillsMatch + clientQuality + experienceFit +
    descriptionQuality + competition + recency + inviteBonus
  ));

  return {
    budgetFit,
    skillsMatch,
    clientQuality,
    experienceFit,
    descriptionQuality,
    competition,
    recency,
    inviteBonus,
    total,
  };
}

function computeScamBreakdown(job: JobData, spamFlags: SpamFlag[]): ScamScoreBreakdown {
  const paymentVerificationRisk = scorePaymentVerificationRisk(job);
  const spendRisk = scoreSpendRisk(job);
  const jobsPostedRisk = scoreJobsPostedRisk(job);
  const hireRateRisk = scoreHireRateRisk(job);
  const openJobsRisk = scoreOpenJobsRisk(job);
  const totalHiresRisk = scoreTotalHiresRisk(job);
  const totalActiveRisk = scoreTotalActiveRisk(job);
  const contentFlagsRisk = scoreContentFlagsRisk(job, spamFlags);

  const total = Math.min(100, Math.round(
    paymentVerificationRisk +
    spendRisk +
    jobsPostedRisk +
    hireRateRisk +
    openJobsRisk +
    totalHiresRisk +
    totalActiveRisk +
    contentFlagsRisk
  ));

  return {
    paymentVerificationRisk,
    spendRisk,
    jobsPostedRisk,
    hireRateRisk,
    openJobsRisk,
    totalHiresRisk,
    totalActiveRisk,
    contentFlagsRisk,
    total,
  };
}

/**
 * Budget scoring relative to the freelancer's rate.
 * A $20/hr job scores low for someone charging $60/hr,
 * but high for someone charging $15/hr.
 */
function scoreBudgetFit(job: JobData, profile: ScoringProfile): number {
  const max = SCORE_WEIGHTS.BUDGET_FIT;
  if (job.budget.min === null && job.budget.max === null) return max * 0.3;

  const amount = job.budget.min !== null && job.budget.max !== null
    ? (job.budget.min + job.budget.max) / 2
    : job.budget.max ?? job.budget.min ?? 0;

  if (job.budget.type === 'hourly') {
    const rate = profile.hourlyRate || 30;
    const ratio = amount / rate;
    return scoreByLowerBounds(ratio, 0, [
      [1.2, max],
      [0.8, max * 0.85],
      [0.5, max * 0.5],
      [0.3, max * 0.2],
    ]);
  }

  // Fixed price: compare against equivalent hourly work
  // Estimate project hours from budget, compare against rate
  const estimatedHours = amount / (profile.hourlyRate || 30);
  return scoreByLowerBounds(estimatedHours, 0, [
    [20, max],
    [8, max * 0.8],
    [3, max * 0.5],
    [1, max * 0.25],
  ]);
}

/**
 * Client quality is a composite of verification, spend history,
 * hire rate, and review score. A verified client who has spent $50k+
 * with a 90%+ hire rate is much more likely to be a real, paying client.
 */
function scoreClientQuality(job: JobData): number {
  const max = SCORE_WEIGHTS.CLIENT_QUALITY;
  let score = 0;

  if (job.client.paymentVerified) {
    score += max * CLIENT_QUALITY_PAYMENT_VERIFIED_SCORE;
  }

  score += max * scoreByLowerBounds(job.client.totalSpent, 0, CLIENT_QUALITY_SPEND_BANDS);
  score += max * scoreByLowerBounds(job.client.hireRate, 0, CLIENT_QUALITY_HIRE_RATE_BANDS);
  score += max * scoreByLowerBounds(job.client.reviewScore ?? 0, 0, CLIENT_QUALITY_REVIEW_SCORE_BANDS);
  score += max * scoreByLowerBounds(job.client.totalHires, 0, CLIENT_QUALITY_TOTAL_HIRES_BANDS);

  return Math.round(score);
}

function scorePaymentVerificationRisk(job: JobData): number {
  return job.client.paymentVerified ? 0 : SCAM_SCORE_WEIGHTS.PAYMENT_VERIFICATION;
}

function scoreSpendRisk(job: JobData): number {
  const max = SCAM_SCORE_WEIGHTS.TOTAL_SPENT;
  const spent = job.client.totalSpent;

  return scoreByLowerBounds(spent, max, [
    [50000, 0],
    [10000, Math.round(max * 0.15)],
    [3000, Math.round(max * 0.35)],
    [500, Math.round(max * 0.6)],
    [1, Math.round(max * 0.78)],
  ]);
}

function scoreJobsPostedRisk(job: JobData): number {
  const max = SCAM_SCORE_WEIGHTS.JOBS_POSTED;
  const jobsPosted = job.client.jobsPosted;

  return scoreByLowerBounds(jobsPosted, max, [
    [12, 0],
    [5, Math.round(max * 0.15)],
    [2, Math.round(max * 0.4)],
    [1, Math.round(max * 0.7)],
  ]);
}

function scoreHireRateRisk(job: JobData): number {
  const max = SCAM_SCORE_WEIGHTS.HIRE_RATE;
  return scoreByConditionalLowerBounds(job.client.hireRate, job, 0, HIRE_RATE_RISK_BANDS, max);
}

function scoreOpenJobsRisk(job: JobData): number {
  const max = SCAM_SCORE_WEIGHTS.OPEN_JOBS;
  for (const rule of OPEN_JOBS_RISK_RULES) {
    const result = rule(job, max);
    if (result !== null) return result;
  }

  return max;
}

function scoreContentFlagsRisk(job: JobData, spamFlags: SpamFlag[]): number {
  const max = SCAM_SCORE_WEIGHTS.CONTENT_FLAGS;
  const score = CONTENT_FLAG_RISK_RULES.reduce((total, rule) => total + rule(job, spamFlags, max), 0);

  return Math.min(max, Math.round(score));
}

function scoreTotalHiresRisk(job: JobData): number {
  const max = SCAM_SCORE_WEIGHTS.TOTAL_HIRES;
  if (job.client.jobsPosted === 0) return 0; // New client, don't penalize for no hires yet
  return scoreByLowerBounds(job.client.totalHires, max, TOTAL_HIRES_RISK_BANDS.map(([min, score]) => [min, Math.round(score * max)] as const));
}

function scoreTotalActiveRisk(job: JobData): number {
  const max = SCAM_SCORE_WEIGHTS.TOTAL_ACTIVE;
  // More active contracts = stretched thin. Reverse: low active is good, high is risky.
  return scoreByUpperBounds(job.client.totalActive, max, TOTAL_ACTIVE_RISK_BANDS.map(([upper, score]) => [upper, Math.round(score * max)] as const));
}

/**
 * Experience level matching. Expert freelancers want expert jobs;
 * entry-level freelancers applying to expert jobs signals mismatch.
 */
function scoreExperienceFit(
  jobLevel: 'entry' | 'intermediate' | 'expert',
  userLevel: 'entry' | 'intermediate' | 'expert',
): number {
  const max = SCORE_WEIGHTS.EXPERIENCE_FIT;
  const levels = { entry: 1, intermediate: 2, expert: 3 };
  const diff = Math.abs(levels[jobLevel] - levels[userLevel]);

  if (diff === 0) return max;       // Perfect match
  if (diff === 1) return max * 0.6; // Adjacent level — still viable
  return max * 0.15;                // Two levels apart — poor fit
}

/**
 * Skills matching with fuzzy synonym support.
 * "React" in a job posting should match "React.js" in your profile.
 */
function scoreSkillsMatch(job: JobData, userSkills: string[], profileTerms: string[]): number {
  const max = SCORE_WEIGHTS.SKILLS_MATCH;
  if (userSkills.length === 0 && profileTerms.length === 0) return Math.round(max * 0.25);

  const userNormalized = Array.from(new Set(userSkills.map(normalizeText).filter(Boolean)));
  const profileNormalized = Array.from(new Set(profileTerms.map(normalizeText).filter(Boolean)));
  const matchTerms = Array.from(new Set([...userNormalized, ...profileNormalized]));
  const jobSkills = Array.from(new Set(job.skills.map(normalizeText).filter(Boolean)));
  const titleText = normalizeText(job.title);
  const detailText = normalizeText(`${job.description} ${job.category} ${job.skills.join(' ')}`);

  let explicitMatches = 0;
  for (const jobSkill of jobSkills) {
    if (matchesAnySkillVariant(jobSkill, matchTerms)) {
      explicitMatches++;
    }
  }

  const titleMatches = countProfileSkillMentions(titleText, matchTerms);
  const detailMatches = countProfileSkillMentions(detailText, matchTerms);

  const explicitRatio = jobSkills.length > 0 ? explicitMatches / jobSkills.length : 0;
  const termCount = Math.max(matchTerms.length, 1);
  const titleRatio = titleMatches / Math.min(termCount, 4);
  const detailRatio = detailMatches / Math.min(termCount, 6);

  let composite = (explicitRatio * 0.55) + (titleRatio * 0.25) + (detailRatio * 0.2);
  if (jobSkills.length === 0 && (titleMatches > 0 || detailMatches > 0)) {
    composite = Math.max(composite, 0.38 + Math.min(0.32, (titleRatio * 0.2) + (detailRatio * 0.12)));
  }

  if (composite >= 0.85) return max;
  if (composite >= 0.65) return Math.round(max * 0.82);
  if (composite >= 0.45) return Math.round(max * 0.6);
  if (composite >= 0.25) return Math.round(max * 0.35);
  if (titleMatches > 0 || detailMatches > 0) return Math.round(max * 0.2);
  return 0;
}

/**
 * Competition scoring — fewer proposals = better opportunity.
 * Jobs with 50+ proposals are basically lottery tickets.
 */
function scoreCompetition(proposalCount: number): number {
  const max = SCORE_WEIGHTS.COMPETITION;
  return scoreByUpperBounds(proposalCount, 0, [
    [5, max],
    [10, max * 0.8],
    [20, max * 0.5],
    [35, max * 0.25],
    [50, max * 0.1],
  ]);
}

function scoreDescription(job: JobData, userSkills: string[]): number {
  const max = SCORE_WEIGHTS.DESCRIPTION_QUALITY;
  const description = job.description;
  const len = description.length;

  if (len < 50) return 0;

  let score = 0;
  if (len < 200) score += max * 0.3;
  else if (len < 500) score += max * 0.55;
  else if (len < 2000) score += max * 0.72;
  else score += max * 0.6;

  const bulletCount = (description.match(/(?:^|\n)\s*[-*•]/g) || []).length;
  if (bulletCount >= 2) score += max * 0.1;

  const structureSignals = (description.match(/\b(requirements?|responsibilities|deliverables?|timeline|deadline|scope|must have|nice to have)\b/gi) || []).length;
  if (structureSignals >= 2) score += max * 0.08;

  const detailSignals = (description.match(/\b\d+(?:\+|%|\s*(?:hours?|weeks?|months?|days?))\b/gi) || []).length;
  if (detailSignals >= 2) score += max * 0.08;

  const profileMentions = countProfileSkillMentions(normalizeText(description), userSkills.map(normalizeText).filter(Boolean));
  if (profileMentions >= 2) score += max * 0.14;

  return Math.min(max, Math.round(score));
}

function buildProfileTerms(profile: ScoringProfile): string[] {
  const headlineTerms = profile.headline
    .split(/[|,;/]+/)
    .map((term) => term.trim())
    .filter((term) => term.length >= 3);

  return Array.from(new Set([
    ...profile.skills,
    ...profile.focusTerms,
    ...headlineTerms,
  ].map((term) => term.trim()).filter(Boolean)));
}

function scoreRecency(postedAt: string): number {
  const max = SCORE_WEIGHTS.RECENCY;
  if (!postedAt) return max * 0.3;

  const posted = new Date(postedAt).getTime();
  if (isNaN(posted)) return max * 0.3;

  const hoursAgo = (Date.now() - posted) / (1000 * 60 * 60);

  return scoreByUpperBounds(hoursAgo, 0, [
    [1, max],
    [6, max * 0.8],
    [24, max * 0.5],
    [72, max * 0.3],
  ]);
}

function scoreByLowerBounds(value: number, fallback: number, bands: ReadonlyArray<readonly [number, number]>): number {
  for (const [min, score] of bands) {
    if (value >= min) return score;
  }

  return fallback;
}

function scoreByUpperBounds(value: number, fallback: number, bands: ReadonlyArray<readonly [number, number]>): number {
  for (const [max, score] of bands) {
    if (value <= max) return score;
  }

  return fallback;
}

function scoreByConditionalLowerBounds<T>(
  value: number,
  context: T,
  fallback: number,
  bands: ReadonlyArray<ConditionalThresholdBand<T>>,
  multiplier = 1,
): number {
  for (const [min, score, predicate] of bands) {
    if (value >= min && predicate(context)) return Math.round(score * multiplier);
  }

  return fallback;
}

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9.+#\s/-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getSkillVariants(skill: string): string[] {
  const normalized = normalizeText(skill);
  return Array.from(new Set([normalized, ...(SKILL_SYNONYMS[normalized] ?? []).map(normalizeText)]));
}

function matchesAnySkillVariant(value: string, userSkills: string[]): boolean {
  const normalized = normalizeText(value);
  return userSkills.some((skill) => getSkillVariants(skill).includes(normalized));
}

function countProfileSkillMentions(text: string, userSkills: string[]): number {
  let matches = 0;
  for (const skill of userSkills) {
    const variants = getSkillVariants(skill);
    if (variants.some((variant) => variant && text.includes(variant))) {
      matches++;
    }
  }
  return matches;
}

function isSuspiciouslyHighBudget(job: JobData): boolean {
  if (job.budget.type === 'hourly') {
    return (job.budget.max ?? 0) >= SPAM_THRESHOLDS.SUSPICIOUS_HIGH_HOURLY_RATE;
  }

  return (job.budget.max ?? 0) >= SPAM_THRESHOLDS.SUSPICIOUS_HIGH_FIXED_BUDGET;
}
