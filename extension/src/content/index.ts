import { extractSearchPageJobs, extractJobDetail, ParserHealthMonitor, SEARCH_PAGE_CHECKS, JOB_DETAIL_CHECKS } from '../extractors';
import { injectStyles, injectScoreBadge, injectSpamBadge, injectDraftButton, showParserWarning } from '../overlay/inject';
import { sendMessage } from '../utils/messaging';
import type { ParserHealth, ScoredJob } from '@shared/types';
import { UPWORK_URLS } from '@shared/constants';

let lastProcessedUrl = '';
let isProcessing = false;
let lastProcessedAt = 0;
let currentParserHealth: ParserHealth | null = null;

const SEARCH_TILE_SELECTOR = '[data-test="job-tile-list"] section, .job-tile, article[data-ev-label="search_results_impression"], article[data-test="JobTile"]';
const TITLE_SELECTOR = '.job-tile-title a, [data-test="job-tile-title-link"], [data-test="job-tile-title"] a, h2 a, h3 a[href*="/jobs/"], h4 a[href*="/jobs/"]';

function detectPageType(): 'search' | 'job-detail' | 'unknown' {
  const url = window.location.href;
  if (url.includes('/search/jobs') || url.includes('/nx/search/jobs') || url.includes('/ab/find-work')) return 'search';
  if (url.includes('/jobs/') || url.includes('/ab/proposals/job/')) return 'job-detail';

  // DOM fallbacks for Upwork SPA routes that don't always expose stable URL patterns.
  if (document.querySelector(SEARCH_TILE_SELECTOR)) return 'search';
  if (document.querySelector('[data-test="submit-proposal"], .submit-proposal-btn, [data-test="job-title"]')) return 'job-detail';

  return 'unknown';
}

function hasUnscoredTiles(): boolean {
  const tiles = document.querySelectorAll(SEARCH_TILE_SELECTOR);
  if (tiles.length === 0) return false;

  return Array.from(tiles).some((tile) => {
    const title = tile.querySelector(TITLE_SELECTOR);
    if (!title) return false;
    return !title.parentElement?.querySelector('.uc-score-badge');
  });
}

async function processPage(): Promise<void> {
  const url = window.location.href;
  const now = Date.now();
  const sameUrl = url === lastProcessedUrl;
  const recentlyProcessed = now - lastProcessedAt < 2000;
  if (isProcessing || (sameUrl && recentlyProcessed && !hasUnscoredTiles())) return;

  isProcessing = true;
  lastProcessedUrl = url;
  lastProcessedAt = now;

  const pageType = detectPageType();
  if (pageType === 'unknown') {
    isProcessing = false;
    return;
  }

  // Check feature flags
  const flags = await sendMessage({ type: 'GET_FEATURE_FLAGS' }) as any;
  if (!flags?.overlayEnabled) {
    isProcessing = false;
    return;
  }

  // Run parser health check
  const checks = pageType === 'search' ? SEARCH_PAGE_CHECKS : JOB_DETAIL_CHECKS;
  const monitor = new ParserHealthMonitor(pageType, checks);
  const health = monitor.evaluate();
  currentParserHealth = health;

  // Report health to background
  sendMessage({ type: 'PARSER_HEALTH_REPORT', payload: health });

  if (health.status === 'broken') {
    showParserWarning('broken', health.failedSelectors);
    isProcessing = false;
    return;
  }

  if (health.status === 'degraded') {
    showParserWarning('degraded', health.failedSelectors);
  }

  injectStyles();

  try {
    if (pageType === 'search') {
      await processSearchPage();
    } else {
      await processJobDetailPage();
    }
  } catch (err) {
    console.error('[Upwork Copilot] Page processing error:', err);
  }

  isProcessing = false;
}

async function processSearchPage(): Promise<void> {
  const jobs = extractSearchPageJobs();
  if (jobs.length === 0) return;

  const response = await sendMessage({
    type: 'JOBS_EXTRACTED',
    payload: jobs,
  }) as { scored: ScoredJob[] };

  if (!response?.scored) return;

  // Match scored jobs to DOM tiles and inject overlays
  const tiles = document.querySelectorAll(
    SEARCH_TILE_SELECTOR
  );

  const tileEntries = Array.from(tiles).map((tile, index) => ({
    tile,
    scored: response.scored[index],
  })).filter((entry): entry is { tile: Element; scored: ScoredJob } => Boolean(entry.scored));

  tileEntries.forEach(({ tile, scored }) => {
    const titleEl = tile.querySelector(TITLE_SELECTOR);
    if (!titleEl) return;

    injectScoreBadge(titleEl, scored);
    injectSpamBadge(titleEl, scored);
  });
}

async function processJobDetailPage(): Promise<void> {
  const job = extractJobDetail();
  if (!job) return;

  const response = await sendMessage({
    type: 'JOBS_EXTRACTED',
    payload: [job],
  }) as { scored: ScoredJob[] };

  if (!response?.scored?.[0]) return;

  const scored = response.scored[0];
  const titleEl = document.querySelector(
    '.air3-card-section h4, [data-test="job-title"], header h4'
  );

  if (titleEl) {
    injectScoreBadge(titleEl, scored);
    injectSpamBadge(titleEl, scored);
  }

  // Inject draft button near the "Submit a Proposal" button or at the end of the description
  const proposalBtn = document.querySelector('[data-test="submit-proposal"], .submit-proposal-btn');
  const descSection = document.querySelector('[data-test="description"], .job-description');
  const draftContainer = proposalBtn?.parentElement ?? descSection;

  if (draftContainer) {
    injectDraftButton(draftContainer, scored);
  }
}

// Initial processing
processPage();

// Watch for SPA navigation (Upwork uses client-side routing)
const observer = new MutationObserver(() => {
  setTimeout(processPage, 300);
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
});

// Also handle popstate for back/forward navigation
window.addEventListener('popstate', () => {
  lastProcessedUrl = '';
  setTimeout(processPage, 500);
});

// Instant alert sound — plays a short tone when background signals a strong match
chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === 'PLAY_ALERT_SOUND') {
    playAlertBeep();
  }
});

function playAlertBeep(): void {
  try {
    const ctx = new AudioContext();
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.type = 'sine';
    oscillator.frequency.value = 880; // A5 — clear, not jarring
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    oscillator.start(ctx.currentTime);
    oscillator.stop(ctx.currentTime + 0.35);
    oscillator.onended = () => ctx.close();
  } catch {
    // AudioContext unavailable in this context
  }
}
