import type { JobData, BudgetInfo, ClientInfo } from '@shared/types';

function safeText(el: Element | null): string {
  return el?.textContent?.trim() ?? '';
}

function safeAttr(el: Element | null, attr: string): string {
  return el?.getAttribute(attr)?.trim() ?? '';
}

function parseNumber(text: string): number {
  const cleaned = text.replace(/[^0-9.]/g, '');
  return parseFloat(cleaned) || 0;
}

export function extractJobDetail(): JobData | null {
  const titleEl = document.querySelector(
    '.air3-card-section h4, [data-test="job-title"], header h4'
  );
  if (!titleEl) return null;

  const title = safeText(titleEl);

  const descEl = document.querySelector(
    '[data-test="description"], .job-description, .break.word-break'
  );
  const description = safeText(descEl);

  const budget = parseDetailBudget();
  const client = parseDetailClient();

  const skillEls = document.querySelectorAll(
    '[data-test="skills-list"] .air3-token, [data-test="attrs-item"], .skills-list span'
  );
  const skills = Array.from(skillEls).map((el) => safeText(el)).filter(Boolean);

  const categoryEl = document.querySelector('[data-test="category"], .job-category');
  const category = safeText(categoryEl);

  const timeEl = document.querySelector('[data-test="posted-on"], time');
  const postedAt = safeAttr(timeEl, 'datetime') || safeText(timeEl);

  const proposalsEl = document.querySelector('[data-test="proposals"], .proposals');
  const proposalCount = parseNumber(safeText(proposalsEl));

  const tierEl = document.querySelector('[data-test="experience-level"], [data-test="contractor-tier"]');
  const tierText = safeText(tierEl).toLowerCase();
  let experienceLevel: JobData['experienceLevel'] = 'intermediate';
  if (tierText.includes('entry')) experienceLevel = 'entry';
  else if (tierText.includes('expert')) experienceLevel = 'expert';

  const lengthEl = document.querySelector('[data-test="duration"], [data-test="project-length"]');

  const url = window.location.href;
  const idMatch = url.match(/~([a-zA-Z0-9]+)/);

  return {
    id: idMatch ? idMatch[1] : url,
    title,
    description,
    budget,
    client,
    skills,
    category,
    postedAt,
    proposalCount,
    jobType: budget.type,
    experienceLevel,
    projectLength: safeText(lengthEl),
    inviteOnly: !!document.querySelector('[data-test="invite-only"]'),
    url,
    extractedAt: Date.now(),
  };
}

function parseDetailBudget(): BudgetInfo {
  const fixedEl = document.querySelector('[data-test="budget"]');
  const hourlyEl = document.querySelector('[data-test="hourly-rate"]');

  if (hourlyEl) {
    const text = safeText(hourlyEl);
    const parts = text.match(/\$?([\d.]+)\s*-\s*\$?([\d.]+)/);
    return {
      min: parts ? parseNumber(parts[1]) : null,
      max: parts ? parseNumber(parts[2]) : null,
      currency: 'USD',
      type: 'hourly',
    };
  }

  if (fixedEl) {
    const text = safeText(fixedEl);
    const amount = parseNumber(text);
    return { min: amount, max: amount, currency: 'USD', type: 'fixed' };
  }

  return { min: null, max: null, currency: 'USD', type: 'fixed' };
}

function parseDetailClient(): ClientInfo {
  const sidebar = document.querySelector(
    '[data-test="about-client"], .client-info, aside'
  );
  if (!sidebar) {
    return {
      name: '',
      country: '',
      paymentVerified: false,
      totalSpent: 0,
      hireRate: 0,
      jobsPosted: 0,
      openJobs: 0,
      totalHires: 0,
      totalActive: 0,
      reviewScore: null,
      memberSince: null,
    };
  }

  const spentEl = sidebar.querySelector('[data-test="total-spent"], .client-spendings');
  const verifiedEl = sidebar.querySelector('[data-test="payment-verified"], .payment-verified');
  const countryEl = sidebar.querySelector('[data-test="client-country"], .client-country, [data-test="location"]');
  const ratingEl = sidebar.querySelector('[data-test="client-rating"], .rating');
  const hireRateEl = sidebar.querySelector('[data-test="hire-rate"]');
  const jobsEl = sidebar.querySelector('[data-test="jobs-posted"]');
  const openJobsEl = sidebar.querySelector('[data-test="open-jobs"], [data-test="client-open-jobs"], .open-jobs');
  const memberEl = sidebar.querySelector('[data-test="member-since"]');
  const openJobsMatch = safeText(sidebar).match(/(\d+)\s+open\s+jobs?/i);
  const totalHiresEl = sidebar.querySelector('[data-test="total-hires"]');
  const totalHiresMatch = safeText(sidebar).match(/(\d+)\s+hires?/i);
  const activeContractsEl = sidebar.querySelector('[data-test="active-contracts"]');
  const activeContractsMatch = safeText(sidebar).match(/(\d+)\s+active/i);

  return {
    name: '',
    country: safeText(countryEl),
    paymentVerified: !!verifiedEl,
    totalSpent: parseNumber(safeText(spentEl)),
    hireRate: hireRateEl ? parseNumber(safeText(hireRateEl)) : 0,
    jobsPosted: jobsEl ? parseNumber(safeText(jobsEl)) : 0,
    openJobs: openJobsEl ? parseNumber(safeText(openJobsEl)) : openJobsMatch ? parseNumber(openJobsMatch[1]) : 0,
    totalHires: totalHiresEl ? parseNumber(safeText(totalHiresEl)) : totalHiresMatch ? parseNumber(totalHiresMatch[1]) : 0,
    totalActive: activeContractsEl ? parseNumber(safeText(activeContractsEl)) : activeContractsMatch ? parseNumber(activeContractsMatch[1]) : 0,
    reviewScore: ratingEl ? parseNumber(safeText(ratingEl)) : null,
    memberSince: safeText(memberEl) || null,
  };
}
