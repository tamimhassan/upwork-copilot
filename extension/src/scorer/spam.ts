import type { JobData, SpamFlag } from '@shared/types';
 
// Reference-repo aligned: requires whitespace boundaries to avoid false positives
// on version numbers, zip codes, and ID strings embedded in technical descriptions.
// Pattern: space + optional country code + area code + 7-digit number + space
const PHONE_REGEX = /\s(?:\+\d{1,2}\s?)?(?:1[\s.-]?)?\(?\d{3}\)?[\s.\-]\d{3}[\s.\-]\d{4,6}\s/i;
const EMAIL_REGEX = /[\w.+-]+@[\w-]+\.[\w.-]{2,}/i;

/**
 * Scam keyword categories, sourced from Upwork community reports.
 * Each category targets a different scam archetype that freelancers
 * encounter on the platform.
 */

// Off-platform communication — classic redirect-to-scam pattern
const OFFSITE_KEYWORDS = [
  'contact me at',
  'send samples to email',
  'send your work to',
  'contact me on whatsapp',
  'reach me on whatsapp',
  'message me on whatsapp',
  'whatsapp me at',
  'my whatsapp',
  'telegram me',
  'contact me on telegram',
  'message me on telegram',
  'message me on',
  'text me at',
  'call me at',
  'reach me at',
  'reach out via',
  'add me on skype',
  'skype id',
  'my email is',
  'email me directly',
  'contact us outside',
  'chat on discord',
  'join our slack',
  'dm me on',
];

// Payment outside Upwork — money laundering / fraud
const OFFSITE_PAYMENT_KEYWORDS = [
  'pay you via',
  'pay via paypal',
  'pay through zelle',
  'pay through venmo',
  'western union',
  'money transfer',
  'crypto payment only',
  'bitcoin payment',
  'gift card',
  'direct bank transfer',
  'cashapp',
  'pay you directly',
  'wire transfer',
  'payment outside upwork',
  'off-platform payment',
];

// Free work / exploitation
const EXPLOITATION_KEYWORDS = [
  'work for free',
  'unpaid trial',
  'unpaid test',
  'free trial task',
  'free sample',
  'prove yourself first',
  'do this test for free',
  'complete this task first',
  'no pay for trial',
  'paid after approval',
  'free work first',
  'show us your skills first',
  'spec work',
  'test project no pay',
];

// Identity harvesting / phishing
const IDENTITY_KEYWORDS = [
  'send me your id',
  'need your passport',
  'copy of your id',
  'bank account details',
  'social security',
  'send your address',
  'personal information form',
  'fill out this form',
  'provide your credentials',
  'share your login',
  'account access',
  'need your ssn',
  'government id',
];

// Advance fee / deposit scam
const ADVANCE_FEE_KEYWORDS = [
  'advance payment required',
  'pay a fee',
  'registration fee',
  'security deposit required',
  'pay upfront',
  'small investment needed',
  'buy the software',
  'purchase required',
  'subscription required first',
  'training fee',
  'certification fee',
  'pay for materials',
];

// Check deposit / overpayment scam
const FINANCIAL_SCAM_KEYWORDS = [
  'check deposit',
  'deposit this check',
  'overpayment',
  'refund the difference',
  'money mule',
  'receive payments for',
  'forward payments',
  'process transactions',
  'transfer funds',
];

const BUY_REVIEW_KEYWORDS = [
  'buy our product and leave a review',
  'purchase our product and review it',
  'amazon review',
  'leave a 5 star review',
  'app store review',
  'google play review',
  'trustpilot review',
  'honest review after purchase',
];

const ACCOUNT_RENTAL_KEYWORDS = [
  'buy your upwork account',
  'rent your upwork account',
  'lease your upwork account',
  'use your upwork profile',
  'upwork account for sale',
  'share your upwork account',
];

const APPLICATION_FEE_KEYWORDS = [
  'job security fee',
  'onboarding fee',
  'application fee',
  'processing fee',
  'training fee',
  'pay to apply',
];

export function detectSpam(job: JobData): SpamFlag[] {
  const flags: SpamFlag[] = [];
  const descLower = job.description.toLowerCase();
  const titleLower = job.title.toLowerCase();
  const combined = `${titleLower} ${descLower}`;

  if (PHONE_REGEX.test(job.description) || EMAIL_REGEX.test(job.description)) {
    pushUniqueFlag(flags, {
      rule: 'direct-contact-info',
      reason: 'Job post includes phone number or email address — classic off-platform contact pattern',
      severity: 'high',
    });
  }

  // ── Keyword-based scam detection ──

  const keywordChecks: Array<{ keywords: string[]; rule: string; reason: string; severity: SpamFlag['severity'] }> = [
    {
      keywords: OFFSITE_KEYWORDS,
      rule: 'offsite-communication',
      reason: 'Asks to communicate off-platform — common scam redirect',
      severity: 'high',
    },
    {
      keywords: OFFSITE_PAYMENT_KEYWORDS,
      rule: 'offsite-payment',
      reason: 'Offers payment outside Upwork — violates ToS, likely fraud',
      severity: 'high',
    },
    {
      keywords: EXPLOITATION_KEYWORDS,
      rule: 'free-work-request',
      reason: 'Asks for free/unpaid work — exploitation pattern',
      severity: 'high',
    },
    {
      keywords: IDENTITY_KEYWORDS,
      rule: 'identity-harvesting',
      reason: 'Requests personal identity info — phishing risk',
      severity: 'high',
    },
    {
      keywords: ADVANCE_FEE_KEYWORDS,
      rule: 'advance-fee-scam',
      reason: 'Requires upfront payment — advance fee scam pattern',
      severity: 'high',
    },
    {
      keywords: FINANCIAL_SCAM_KEYWORDS,
      rule: 'financial-scam',
      reason: 'Involves money handling — check deposit or mule scam',
      severity: 'high',
    },
    {
      keywords: BUY_REVIEW_KEYWORDS,
      rule: 'paid-review-scam',
      reason: 'Asks you to buy products or leave reviews — fake review scam',
      severity: 'high',
    },
    {
      keywords: ACCOUNT_RENTAL_KEYWORDS,
      rule: 'account-rental-scam',
      reason: 'Asks to buy or rent an Upwork account — immediate trust risk',
      severity: 'high',
    },
    {
      keywords: APPLICATION_FEE_KEYWORDS,
      rule: 'application-fee-scam',
      reason: 'Requests a fee before work starts — classic advance-fee pattern',
      severity: 'high',
    },
  ];

  for (const check of keywordChecks) {
    for (const keyword of check.keywords) {
      if (combined.includes(keyword)) {
        pushUniqueFlag(flags, {
          rule: check.rule,
          reason: check.reason,
          severity: check.severity,
        });
        break; // One flag per category
      }
    }
  }

  // Suspicious link patterns in description
  const linkPatterns = /(?:bit\.ly|tinyurl|goo\.gl|t\.co|shorturl|is\.gd|buff\.ly|ow\.ly|adf\.ly|linktr\.ee|cutt\.ly)[\/\s]/i;
  if (linkPatterns.test(job.description)) {
    pushUniqueFlag(flags, {
      rule: 'shortened-links',
      reason: 'Contains URL shorteners — often used to hide phishing links',
      severity: 'high',
    });
  }

  return flags;
}

export function isExplicitSpam(spamFlags: SpamFlag[]): boolean {
  return spamFlags.some((flag) => flag.severity === 'high');
}

function pushUniqueFlag(flags: SpamFlag[], flag: SpamFlag): void {
  if (flags.some((existing) => existing.rule === flag.rule)) {
    return;
  }

  flags.push(flag);
}
