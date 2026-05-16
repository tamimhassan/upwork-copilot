export const API_BASE_URL = 'http://localhost:3001/api';

export const UPWORK_URLS = {
  SEARCH: 'https://www.upwork.com/nx/search/jobs',
  JOB_DETAIL: 'https://www.upwork.com/jobs/',
  FREELANCER_SEARCH: 'https://www.upwork.com/nx/search/talent',
} as const;

// Scoring weights (total = 100) — profile-relative scoring
// Budget and skills are weighted highest because they're the strongest
// signal of whether a job is worth pursuing for THIS freelancer.
export const SCORE_WEIGHTS = {
  BUDGET_FIT: 20,          // How well the budget matches the freelancer's rate
  SKILLS_MATCH: 24,        // Strongest win signal: overlap with the freelancer's stack
  CLIENT_QUALITY: 18,      // Composite: verified + spend + hire rate + reviews (boosted — hire rate matters)
  EXPERIENCE_FIT: 12,      // Job level matches freelancer level
  DESCRIPTION_QUALITY: 8,  // Specificity, structure, and technical clarity signals
  COMPETITION: 8,          // Proposal count — fewer = better opportunity
  RECENCY: 6,              // Fresher jobs = more chance of getting noticed
  INVITE_BONUS: 4,         // Invited jobs are pre-qualified
} as const;

export const SCAM_SCORE_WEIGHTS = {
  PAYMENT_VERIFICATION: 20,
  TOTAL_SPENT: 16,
  JOBS_POSTED: 8,
  HIRE_RATE: 16,   // Low hire rate is a strong scam/ghost-client signal
  OPEN_JOBS: 6,
  TOTAL_HIRES: 8,  // Zero hires with many posts = ghost client
  TOTAL_ACTIVE: 8, // Many active contracts = stretched thin or churn factory
  CONTENT_FLAGS: 18,
} as const;

export const SPAM_THRESHOLDS = {
  MIN_HOURLY_RATE: 5,
  MIN_FIXED_BUDGET: 20,
  MAX_CAPS_RATIO: 0.4,
  MIN_DESCRIPTION_LENGTH: 50,
  MAX_PROPOSAL_SPAM_SIGNAL: 50, // Jobs with 50+ proposals are low-opportunity
  SUSPICIOUS_CLIENT_AGE_DAYS: 7, // Client account younger than 7 days
  SAFE_OPEN_JOBS_MAX: 2,
  SUSPICIOUS_HIGH_HOURLY_RATE: 120,
  SUSPICIOUS_HIGH_FIXED_BUDGET: 5000,
} as const;

export const DEFAULTS = {
  SCORE_THRESHOLD: 60,
  SCAM_SCORE_THRESHOLD: 65,
  DRAFT_RATE_LIMIT: 10,
  JWT_EXPIRY_HOURS: 24,
  MAX_ALERTS_STORED: 500,
} as const;
