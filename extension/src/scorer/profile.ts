export interface ScoringProfile {
  skills: string[];
  headline: string;
  focusTerms: string[];
  hourlyRate: number;
  experienceLevel: 'entry' | 'intermediate' | 'expert';
  budgetMin: number;
  budgetMax: number;
}

export const DEFAULT_SCORING_PROFILE: ScoringProfile = {
  // Pre-filled for: React / Next.js Developer | React Native | NestJS @ $15/hr
  skills: [
    'React', 'Next.js', 'React Native', 'Expo', 'TypeScript',
    'Node.js', 'Express', 'NestJS', 'GraphQL', 'PostgreSQL',
    'MongoDB', 'Supabase',
  ],
  headline: 'React / Next.js Developer | React Native | NestJS',
  focusTerms: [
    'SaaS', 'dashboard', 'admin panel', 'mobile app',
    'REST API', 'GraphQL API', 'landing page', 'web scraping',
    'performance optimization',
  ],
  hourlyRate: 15,
  experienceLevel: 'intermediate',
  budgetMin: 10,
  budgetMax: 50,
};

export function mergeScoringProfile(
  profile?: Partial<ScoringProfile>,
  userSkills: string[] = [],
): ScoringProfile {
  return {
    ...DEFAULT_SCORING_PROFILE,
    ...profile,
    skills: userSkills.length > 0 ? userSkills : profile?.skills ?? DEFAULT_SCORING_PROFILE.skills,
    focusTerms: profile?.focusTerms ?? DEFAULT_SCORING_PROFILE.focusTerms,
    headline: profile?.headline ?? DEFAULT_SCORING_PROFILE.headline,
  };
}
