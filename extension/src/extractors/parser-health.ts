import type { ParserHealth } from '@shared/types';

interface SelectorCheck {
  name: string;
  selector: string;
  required: boolean;
}

export class ParserHealthMonitor {
  private checks: SelectorCheck[] = [];
  private pageType: ParserHealth['pageType'] = 'unknown';

  constructor(pageType: ParserHealth['pageType'], checks: SelectorCheck[]) {
    this.pageType = pageType;
    this.checks = checks;
  }

  evaluate(): ParserHealth {
    const failedSelectors: string[] = [];

    for (const check of this.checks) {
      const element = document.querySelector(check.selector);
      if (!element && check.required) {
        failedSelectors.push(check.name);
      }
    }

    const requiredChecks = this.checks.filter((c) => c.required);
    const failRatio = requiredChecks.length > 0
      ? failedSelectors.length / requiredChecks.length
      : 0;

    let status: ParserHealth['status'];
    if (failRatio === 0) {
      status = 'healthy';
    } else if (failRatio > 0.5) {
      status = 'broken';
    } else {
      status = 'degraded';
    }

    return {
      status,
      lastCheck: Date.now(),
      failedSelectors,
      pageType: this.pageType,
    };
  }
}

export const SEARCH_PAGE_CHECKS: SelectorCheck[] = [
  { name: 'job-tile', selector: '[data-test="job-tile-list"] section, .job-tile, article[data-test="JobTile"]', required: true },
  { name: 'job-title', selector: '.job-tile-title a, [data-test="job-tile-title-link"], [data-test="job-tile-title"] a, h3 a[href*="/jobs/"]', required: true },
  { name: 'job-budget', selector: '[data-test="budget"], .js-budget, [data-test="is-fixed-price"]', required: false },
  { name: 'client-info', selector: '[data-test="client-info"], .client-info', required: false },
];

export const JOB_DETAIL_CHECKS: SelectorCheck[] = [
  { name: 'job-title', selector: '.air3-card-section h4, [data-test="job-title"], header h4', required: true },
  { name: 'job-description', selector: '[data-test="description"], .job-description, .break', required: true },
  { name: 'job-budget', selector: '[data-test="budget"], [data-test="hourly-rate"]', required: false },
  { name: 'client-sidebar', selector: '.client-info, [data-test="about-client"]', required: false },
  { name: 'skills-list', selector: '[data-test="skills-list"], .skills-list, .air3-token', required: false },
];
