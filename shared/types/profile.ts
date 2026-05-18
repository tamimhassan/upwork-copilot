export interface UserProfile {
  id: string;
  deviceId: string;
  title: string;
  overview: string;
  skills: string[];
  hourlyRate: number;
  portfolioHighlights: string[];
  experienceLevel: 'entry' | 'intermediate' | 'expert';
  preferredJobTypes: ('fixed' | 'hourly')[];
  budgetMin: number;
  budgetMax: number;
  tonePreference: 'professional' | 'friendly' | 'direct';
  customInstructions: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProposalDraft {
  id: string;
  jobId: string;
  jobTitle: string;
  content: string;
  generatedAt: string;
  profileSnapshot: Partial<UserProfile>;
}

export interface AlertConfig {
  scoreThreshold: number;
  enableDesktopNotifications: boolean;
  enableSound: boolean;
  mutedCategories: string[];
  mutedKeywords: string[];
}

export interface FeatureFlags {
  overlayEnabled: boolean;
  alertsEnabled: boolean;
  draftingEnabled: boolean;
  scoringEnabled: boolean;
  spamDetectionEnabled: boolean;
}

export interface ParserHealth {
  status: 'healthy' | 'degraded' | 'broken';
  lastCheck: number;
  failedSelectors: string[];
  pageType: 'search' | 'job-detail' | 'unknown';
}
