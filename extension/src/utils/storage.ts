import type { AlertConfig, FeatureFlags, ParserHealth } from '@shared/types';
import type { ScamScoreBreakdown, ScoredJob, WinScoreBreakdown } from '@shared/types';
import type { ScoringProfile } from '../scorer/profile';
import { DEFAULTS } from '@shared/constants';
import { isExplicitSpam } from '../scorer/spam';

const KEYS = {
  ALERT_CONFIG: 'alertConfig',
  FEATURE_FLAGS: 'featureFlags',
  PARSER_HEALTH: 'parserHealth',
  SCORED_JOBS: 'scoredJobs',
  AUTH_TOKEN: 'authToken',
  DEVICE_ID: 'deviceId',
  BACKEND_URL: 'backendUrl',
  USER_SKILLS: 'userSkills',
  SCORING_PROFILE: 'scoringProfile',
} as const;

export async function getAlertConfig(): Promise<AlertConfig> {
  const result = await chrome.storage.local.get(KEYS.ALERT_CONFIG);
  return result[KEYS.ALERT_CONFIG] ?? {
    scoreThreshold: DEFAULTS.SCORE_THRESHOLD,
    enableDesktopNotifications: true,
    enableSound: false,
    mutedCategories: [],
    mutedKeywords: [],
  };
}

export async function setAlertConfig(config: AlertConfig): Promise<void> {
  await chrome.storage.local.set({ [KEYS.ALERT_CONFIG]: config });
}

export async function getFeatureFlags(): Promise<FeatureFlags> {
  const result = await chrome.storage.local.get(KEYS.FEATURE_FLAGS);
  return result[KEYS.FEATURE_FLAGS] ?? {
    overlayEnabled: true,
    alertsEnabled: true,
    draftingEnabled: true,
    scoringEnabled: true,
    spamDetectionEnabled: true,
  };
}

export async function setFeatureFlags(flags: FeatureFlags): Promise<void> {
  await chrome.storage.local.set({ [KEYS.FEATURE_FLAGS]: flags });
}

export async function getParserHealth(): Promise<ParserHealth> {
  const result = await chrome.storage.local.get(KEYS.PARSER_HEALTH);
  return result[KEYS.PARSER_HEALTH] ?? {
    status: 'healthy',
    lastCheck: 0,
    failedSelectors: [],
    pageType: 'unknown',
  };
}

export async function setParserHealth(health: ParserHealth): Promise<void> {
  await chrome.storage.local.set({ [KEYS.PARSER_HEALTH]: health });
}

export async function getScoredJobs(): Promise<ScoredJob[]> {
  const result = await chrome.storage.local.get(KEYS.SCORED_JOBS);
  return (result[KEYS.SCORED_JOBS] ?? []).map(normalizeScoredJob);
}

export async function addScoredJob(job: ScoredJob): Promise<void> {
  const jobs = await getScoredJobs();
  jobs.unshift(normalizeScoredJob(job));
  if (jobs.length > DEFAULTS.MAX_ALERTS_STORED) {
    jobs.length = DEFAULTS.MAX_ALERTS_STORED;
  }
  await chrome.storage.local.set({ [KEYS.SCORED_JOBS]: jobs });
}

export async function getAuthToken(): Promise<string | null> {
  const result = await chrome.storage.local.get(KEYS.AUTH_TOKEN);
  return result[KEYS.AUTH_TOKEN] ?? null;
}

export async function setAuthToken(token: string): Promise<void> {
  await chrome.storage.local.set({ [KEYS.AUTH_TOKEN]: token });
}

export async function getDeviceId(): Promise<string> {
  const result = await chrome.storage.local.get(KEYS.DEVICE_ID);
  if (result[KEYS.DEVICE_ID]) return result[KEYS.DEVICE_ID];
  const id = crypto.randomUUID();
  await chrome.storage.local.set({ [KEYS.DEVICE_ID]: id });
  return id;
}

export async function getBackendUrl(): Promise<string> {
  const result = await chrome.storage.local.get(KEYS.BACKEND_URL);
  return result[KEYS.BACKEND_URL] ?? 'http://localhost:3001/api';
}

export async function setBackendUrl(url: string): Promise<void> {
  await chrome.storage.local.set({ [KEYS.BACKEND_URL]: url });
}

export async function getUserSkills(): Promise<string[]> {
  const result = await chrome.storage.local.get(KEYS.USER_SKILLS);
  return result[KEYS.USER_SKILLS] ?? [];
}

export async function setUserSkills(skills: string[]): Promise<void> {
  await chrome.storage.local.set({ [KEYS.USER_SKILLS]: skills });
}

export async function getScoringProfile(): Promise<Partial<ScoringProfile>> {
  const result = await chrome.storage.local.get(KEYS.SCORING_PROFILE);
  return result[KEYS.SCORING_PROFILE] ?? {};
}

export async function setScoringProfile(profile: Partial<ScoringProfile>): Promise<void> {
  await chrome.storage.local.set({ [KEYS.SCORING_PROFILE]: profile });
}

function normalizeScoredJob(job: any): ScoredJob {
  const winScore = typeof job?.winScore === 'number' ? job.winScore : job?.score ?? 0;
  const winScoreBreakdown: WinScoreBreakdown = job?.winScoreBreakdown ?? job?.scoreBreakdown ?? {
    budgetFit: 0,
    skillsMatch: 0,
    clientQuality: 0,
    experienceFit: 0,
    descriptionQuality: 0,
    competition: 0,
    recency: 0,
    inviteBonus: 0,
    total: winScore,
  };
  const scamScore = typeof job?.scamScore === 'number' ? job.scamScore : job?.isSpam ? 100 : (job?.spamFlags?.length ?? 0) > 0 ? 45 : 0;
  const scamBreakdown: ScamScoreBreakdown = job?.scamBreakdown ?? {
    paymentVerificationRisk: 0,
    spendRisk: 0,
    jobsPostedRisk: 0,
    hireRateRisk: 0,
    openJobsRisk: 0,
    totalHiresRisk: 0,
    totalActiveRisk: 0,
    contentFlagsRisk: scamScore,
    total: scamScore,
  };

  return {
    ...job,
    job: {
      ...job.job,
      client: {
        ...job.job?.client,
        openJobs: job.job?.client?.openJobs ?? 0,
        totalHires: job.job?.client?.totalHires ?? 0,
        totalActive: job.job?.client?.totalActive ?? 0,
      },
    },
    score: winScore,
    winScore,
    scamScore,
    scoreBreakdown: winScoreBreakdown,
    winScoreBreakdown,
    scamBreakdown,
    spamFlags: job?.spamFlags ?? [],
    isSpam: isExplicitSpam(job?.spamFlags ?? []),
  };
}
