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

/**
 * Parses Upwork's abbreviated spend amounts like "$3K+", "$1M+", "$50K+".
 * parseNumber() strips the K/M suffix and returns a tiny number — this does it right.
 */
function parseSpentAmount(text: string): number {
  const t = text.trim().toUpperCase().replace(/\s/g, '');
  const match = t.match(/\$?([\d.]+)\s*([KMB]?)\+?/);
  if (!match) return 0;
  const num = parseFloat(match[1]);
  const suffix = match[2];
  if (suffix === 'K') return num * 1_000;
  if (suffix === 'M') return num * 1_000_000;
  if (suffix === 'B') return num * 1_000_000_000;
  return num;
}

function parseBudget(tile: Element): BudgetInfo {
  const budgetEl = tile.querySelector('[data-test="budget"], .js-budget, [data-test="is-fixed-price"]');
  const hourlyEl = tile.querySelector('[data-test="hourly-rate"]');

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

  if (budgetEl) {
    const text = safeText(budgetEl);
    const amount = parseNumber(text);
    return {
      min: amount,
      max: amount,
      currency: 'USD',
      type: text.toLowerCase().includes('hourly') ? 'hourly' : 'fixed',
    };
  }

  return { min: null, max: null, currency: 'USD', type: 'fixed' };
}

function parseClientInfo(tile: Element): ClientInfo {
  // Payment verified: check the CSS class on the badge element.
  // Upwork uses .is-verified / .is-unverified — this is the most reliable signal.
  const verifiedBadge = tile.querySelector('.air3-badge-tagline-sm.is-verified');
  const paymentStatusText = safeText(tile.querySelector('[data-test="payment-verification-status"]'));
  const paymentVerified = !!verifiedBadge || paymentStatusText.toLowerCase().includes('payment verified');

  // Spend amount: Upwork shows abbreviated values like "$3K+" — use parseSpentAmount.
  const formattedAmountEl = tile.querySelector('[data-test="client-spendings"] [data-test="formatted-amount"]');
  const spentText = formattedAmountEl
    ? safeText(formattedAmountEl)
    : safeText(tile.querySelector('[data-test="client-spendings"]'));
  const totalSpent = parseSpentAmount(spentText);

  // Rating: the sr-only span contains "Rating is 4.6 out of 5."
  const ratingText = safeText(tile.querySelector('.air3-rating .sr-only'));
  const ratingMatch = ratingText.match(/([\d.]+)\s+out\s+of/i);
  const reviewScore = ratingMatch ? parseFloat(ratingMatch[1]) : null;

  const countryEl = tile.querySelector('[data-test="client-country"]');
  // Hire rate and jobs posted are NOT present on search-page tiles (profile-page only).
  const hireRateEl = tile.querySelector('[data-test="hire-rate"]');
  const jobsEl = tile.querySelector('[data-test="jobs-posted"]');
  const openJobsEl = tile.querySelector('[data-test="open-jobs"], [data-test="client-open-jobs"]');
  const openJobsMatch = safeText(tile).match(/(\d+)\s+open\s+jobs?/i);
  const totalHiresEl = tile.querySelector('[data-test="total-hires"]');
  const totalHiresMatch = safeText(tile).match(/(\d+)\s+hires?/i);
  const activeContractsEl = tile.querySelector('[data-test="active-contracts"]');
  const activeContractsMatch = safeText(tile).match(/(\d+)\s+active/i);

  return {
    name: '',
    country: safeText(countryEl),
    paymentVerified,
    totalSpent,
    hireRate: hireRateEl ? parseNumber(safeText(hireRateEl)) : 0,
    jobsPosted: jobsEl ? parseNumber(safeText(jobsEl)) : 0,
    openJobs: openJobsEl ? parseNumber(safeText(openJobsEl)) : openJobsMatch ? parseNumber(openJobsMatch[1]) : 0,
    totalHires: totalHiresEl ? parseNumber(safeText(totalHiresEl)) : totalHiresMatch ? parseNumber(totalHiresMatch[1]) : 0,
    totalActive: activeContractsEl ? parseNumber(safeText(activeContractsEl)) : activeContractsMatch ? parseNumber(activeContractsMatch[1]) : 0,
    reviewScore,
    memberSince: null,
  };
}

function extractJobId(url: string): string {
  const match = url.match(/~([a-zA-Z0-9]+)/);
  return match ? match[1] : url;
}

export function extractSearchPageJobs(): JobData[] {
  const tiles = document.querySelectorAll(
    '[data-test="job-tile-list"] section, .job-tile, article[data-ev-label="search_results_impression"], article[data-test="JobTile"]'
  );

  const jobs: JobData[] = [];

  tiles.forEach((tile) => {
    try {
      const titleEl = tile.querySelector('.job-tile-title a, [data-test="job-tile-title-link"], [data-test="job-tile-title"] a, h2 a, h3 a[href*="/jobs/"], h4 a[href*="/jobs/"]');
      if (!titleEl) return;

      const title = safeText(titleEl);
      const url = safeAttr(titleEl, 'href');
      const fullUrl = url.startsWith('http') ? url : `https://www.upwork.com${url}`;

      const descEl = tile.querySelector('[data-test="job-description-text"], .job-description, [data-test="UpCLineClamp"], [data-test="job-description-line-clamp"]');
      const description = safeText(descEl);

      const skillEls = tile.querySelectorAll('[data-test="token"], .air3-token, [data-test="attrs-item"]');
      const skills = Array.from(skillEls).map((el) => safeText(el)).filter(Boolean);

      const proposalsEl = tile.querySelector('[data-test="proposals"], .js-proposals');
      const proposalText = safeText(proposalsEl);
      const proposalCount = parseNumber(proposalText) || 0;

      const timeEl = tile.querySelector('[data-test="posted-on"], time, .job-posting-time');
      const postedAt = safeAttr(timeEl, 'datetime') || safeText(timeEl);

      const typeEl = tile.querySelector('[data-test="experience-level"], [data-test="contractor-tier"]');
      const typeText = safeText(typeEl).toLowerCase();

      let experienceLevel: JobData['experienceLevel'] = 'intermediate';
      if (typeText.includes('entry')) experienceLevel = 'entry';
      else if (typeText.includes('expert')) experienceLevel = 'expert';

      const lengthEl = tile.querySelector('[data-test="duration"], [data-test="project-length"]');

      jobs.push({
        id: extractJobId(fullUrl),
        title,
        description,
        budget: parseBudget(tile),
        client: parseClientInfo(tile),
        skills,
        category: '',
        postedAt,
        proposalCount,
        jobType: parseBudget(tile).type === 'hourly' ? 'hourly' : 'fixed',
        experienceLevel,
        projectLength: safeText(lengthEl),
        inviteOnly: !!tile.querySelector('[data-test="invite-only"]'),
        url: fullUrl,
        extractedAt: Date.now(),
      });
    } catch (err) {
      console.warn('[Upwork Copilot] Failed to extract job tile:', err);
    }
  });

  return jobs;
}
