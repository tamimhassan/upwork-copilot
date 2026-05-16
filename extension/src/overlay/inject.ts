import type { ScoredJob } from '@shared/types';
import { SCORE_WEIGHTS, SCAM_SCORE_WEIGHTS } from '@shared/constants';
import { getRiskBadgeLevel, getWinBadgeLevel } from '../utils/scored-jobs';

const OVERLAY_CLASS = 'uc-overlay';
const BADGE_CLASS = 'uc-score-badge';
const SPAM_CLASS = 'uc-spam-badge';
const DRAFT_BTN_CLASS = 'uc-draft-btn';
const WARNING_CLASS = 'uc-parser-warning';

export function injectStyles(): void {
  if (document.getElementById('uc-injected-styles')) return;

  const style = document.createElement('style');
  style.id = 'uc-injected-styles';
  style.textContent = `
    .${BADGE_CLASS} {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 9px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 700;
      font-family: Avenir Next, Gill Sans, Trebuchet MS, Segoe UI, sans-serif;
      line-height: 1;
      margin-left: 8px;
      vertical-align: middle;
      border: 1px solid transparent;
      box-shadow: 0 2px 8px rgba(17,24,39,0.08);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
      cursor: default;
    }
    .${BADGE_CLASS}:hover {
      transform: translateY(-1px);
      box-shadow: 0 8px 16px rgba(17,24,39,0.14);
    }
    .${BADGE_CLASS}--high { background: linear-gradient(135deg, #dcfce7, #c0f4d3); color: #0a6a43; border-color: #9be8bf; }
    .${BADGE_CLASS}--medium { background: linear-gradient(135deg, #fef3c7, #fde68a); color: #8b5e1f; border-color: #f3d26b; }
    .${BADGE_CLASS}--low { background: linear-gradient(135deg, #fee2e2, #fecaca); color: #9f2f28; border-color: #f5aaa5; }

    .${SPAM_CLASS} {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 4px 9px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 600;
      background: linear-gradient(135deg, #fff1f1, #ffe3e3);
      color: #a2322b;
      margin-left: 6px;
      font-family: Avenir Next, Gill Sans, Trebuchet MS, Segoe UI, sans-serif;
      border: 1px solid #f4b3b0;
      box-shadow: 0 2px 8px rgba(17,24,39,0.08);
      transition: transform 0.15s ease, box-shadow 0.15s ease;
      cursor: default;
    }
    .${SPAM_CLASS}:hover {
      transform: translateY(-1px);
      box-shadow: 0 8px 16px rgba(17,24,39,0.14);
    }
    .${SPAM_CLASS}--high { background: linear-gradient(135deg, #fff1f1, #ffd7d7); color: #a2322b; border-color: #f0a2a0; }
    .${SPAM_CLASS}--medium { background: linear-gradient(135deg, #fff7dd, #ffe9ae); color: #8b5e1f; border-color: #eed38a; }
    .${SPAM_CLASS}--low { background: linear-gradient(135deg, #e6faf0, #d2f3e0); color: #0a6a43; border-color: #a8e1c1; }

    .${DRAFT_BTN_CLASS} {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 6px 12px;
      border-radius: 10px;
      font-size: 13px;
      font-weight: 700;
      background: linear-gradient(125deg, #0f8f5a, #14b16f);
      color: #fff;
      border: none;
      cursor: pointer;
      font-family: Avenir Next, Gill Sans, Trebuchet MS, Segoe UI, sans-serif;
      margin-top: 8px;
      transition: transform 0.15s, box-shadow 0.15s;
      box-shadow: 0 8px 16px rgba(15,143,90,0.22);
    }
    .${DRAFT_BTN_CLASS}:hover { transform: translateY(-1px); box-shadow: 0 12px 18px rgba(15,143,90,0.28); }
    .${DRAFT_BTN_CLASS}:disabled { background: #ccc; cursor: wait; }

    .${WARNING_CLASS} {
      padding: 10px 16px;
      border-radius: 10px;
      font-size: 13px;
      font-family: Avenir Next, Gill Sans, Trebuchet MS, Segoe UI, sans-serif;
      margin: 8px 0;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .${WARNING_CLASS}--degraded { background: #fef3c7; color: #92400e; border: 1px solid #fde68a; }
    .${WARNING_CLASS}--broken { background: #fee2e2; color: #991b1b; border: 1px solid #fecaca; }

    .uc-score-tooltip {
      position: absolute;
      z-index: 99999;
      background: #1f2937;
      color: #f9fafb;
      padding: 10px 14px;
      border-radius: 8px;
      font-size: 12px;
      line-height: 1.5;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      max-width: 280px;
      pointer-events: none;
      font-family: Avenir Next, Gill Sans, Trebuchet MS, Segoe UI, sans-serif;
    }

    .uc-draft-panel {
      background: #fff;
      border: 1px solid #e5e7eb;
      border-radius: 12px;
      padding: 16px;
      margin-top: 12px;
      box-shadow: 0 10px 20px rgba(17,24,39,0.12);
      font-family: Avenir Next, Gill Sans, Trebuchet MS, Segoe UI, sans-serif;
    }
    .uc-draft-panel textarea {
      width: 100%;
      min-height: 180px;
      padding: 10px;
      border: 1px solid #d1d5db;
      border-radius: 6px;
      font-size: 14px;
      font-family: inherit;
      resize: vertical;
      line-height: 1.5;
    }
    .uc-draft-panel__actions {
      display: flex;
      gap: 8px;
      margin-top: 10px;
    }
    .uc-draft-panel__copy {
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 13px;
      font-weight: 500;
      background: #14a800;
      color: #fff;
      border: none;
      cursor: pointer;
    }
    .uc-draft-panel__close {
      padding: 6px 14px;
      border-radius: 6px;
      font-size: 13px;
      background: #f3f4f6;
      color: #374151;
      border: 1px solid #d1d5db;
      cursor: pointer;
    }
  `;
  document.head.appendChild(style);
}

export function injectScoreBadge(titleElement: Element, scored: ScoredJob): void {
  const existing = titleElement.parentElement?.querySelector(`.${BADGE_CLASS}`);
  if (existing) existing.remove();

  const badge = document.createElement('span');
  const level = getWinBadgeLevel(scored.winScore);
  badge.className = `${BADGE_CLASS} ${BADGE_CLASS}--${level}`;
  badge.textContent = `Win ${scored.winScore}`;
  attachBadgeTooltip(badge, scored, formatWinBreakdown(scored));

  titleElement.parentElement?.insertBefore(badge, titleElement.nextSibling);
}

export function injectSpamBadge(titleElement: Element, scored: ScoredJob): void {
  const existing = titleElement.parentElement?.querySelector(`.${SPAM_CLASS}`);
  if (existing) existing.remove();

  const badge = document.createElement('span');
  const level = getRiskBadgeLevel(scored.scamScore);
  badge.className = `${SPAM_CLASS} ${SPAM_CLASS}--${level}`;
  badge.textContent = `Risk ${scored.scamScore}`;
  attachBadgeTooltip(badge, scored, formatScamBreakdown(scored));

  const scoreBadge = titleElement.parentElement?.querySelector(`.${BADGE_CLASS}`);
  const insertAfter = scoreBadge ?? titleElement;
  insertAfter.parentElement?.insertBefore(badge, insertAfter.nextSibling);
}

export function injectDraftButton(container: Element, scored: ScoredJob): void {
  if (container.querySelector(`.${DRAFT_BTN_CLASS}`)) return;

  const btn = document.createElement('button');
  btn.className = DRAFT_BTN_CLASS;
  btn.textContent = '✍ Draft Proposal';
  btn.addEventListener('click', () => handleDraftClick(btn, scored));
  container.appendChild(btn);
}

async function handleDraftClick(btn: HTMLButtonElement, scored: ScoredJob): Promise<void> {
  btn.disabled = true;
  btn.textContent = '⏳ Generating...';

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'GENERATE_DRAFT',
      payload: { jobData: scored.job },
    });

    if (response?.error) {
      btn.textContent = '❌ Failed';
      btn.title = response.error;
      setTimeout(() => {
        btn.textContent = '✍ Draft Proposal';
        btn.disabled = false;
      }, 3000);
      return;
    }

    showDraftPanel(btn, response.draft);
  } catch (err) {
    btn.textContent = '❌ Backend offline';
    setTimeout(() => {
      btn.textContent = '✍ Draft Proposal';
      btn.disabled = false;
    }, 3000);
  }
}

function showDraftPanel(anchorBtn: HTMLButtonElement, draft: string): void {
  const existing = anchorBtn.parentElement?.querySelector('.uc-draft-panel');
  if (existing) existing.remove();

  const panel = document.createElement('div');
  panel.className = 'uc-draft-panel';

  const textarea = document.createElement('textarea');
  textarea.value = draft;

  const actions = document.createElement('div');
  actions.className = 'uc-draft-panel__actions';

  const copyBtn = document.createElement('button');
  copyBtn.className = 'uc-draft-panel__copy';
  copyBtn.textContent = '📋 Copy';
  copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(textarea.value);
    copyBtn.textContent = '✓ Copied!';
    setTimeout(() => { copyBtn.textContent = '📋 Copy'; }, 1500);
  });

  const closeBtn = document.createElement('button');
  closeBtn.className = 'uc-draft-panel__close';
  closeBtn.textContent = 'Close';
  closeBtn.addEventListener('click', () => {
    panel.remove();
    anchorBtn.textContent = '✍ Draft Proposal';
    anchorBtn.disabled = false;
  });

  actions.appendChild(copyBtn);
  actions.appendChild(closeBtn);
  panel.appendChild(textarea);
  panel.appendChild(actions);

  anchorBtn.parentElement?.insertBefore(panel, anchorBtn.nextSibling);
}

export function showParserWarning(status: 'degraded' | 'broken', failedSelectors: string[]): void {
  const existing = document.querySelector(`.${WARNING_CLASS}`);
  if (existing) existing.remove();

  const warning = document.createElement('div');
  warning.className = `${WARNING_CLASS} ${WARNING_CLASS}--${status}`;

  const icon = status === 'broken' ? '🔴' : '🟡';
  const message = status === 'broken'
    ? 'Upwork Copilot: Page structure changed. Scoring disabled until update.'
    : `Upwork Copilot: Some data may be incomplete (${failedSelectors.join(', ')}).`;

  warning.textContent = `${icon} ${message}`;

  const firstSection = document.querySelector('main, [role="main"], .container');
  if (firstSection) {
    firstSection.insertBefore(warning, firstSection.firstChild);
  } else {
    document.body.insertBefore(warning, document.body.firstChild);
  }
}

function formatWinBreakdown(scored: ScoredJob): string {
  const b = scored.winScoreBreakdown;
  return [
    `Win score: ${scored.winScore}/100`,
    `Budget fit: ${Math.round(b.budgetFit)}/${SCORE_WEIGHTS.BUDGET_FIT}`,
    `Skills match: ${Math.round(b.skillsMatch)}/${SCORE_WEIGHTS.SKILLS_MATCH}`,
    `Client quality: ${Math.round(b.clientQuality)}/${SCORE_WEIGHTS.CLIENT_QUALITY}`,
    `Experience fit: ${Math.round(b.experienceFit)}/${SCORE_WEIGHTS.EXPERIENCE_FIT}`,
    `Description: ${Math.round(b.descriptionQuality)}/${SCORE_WEIGHTS.DESCRIPTION_QUALITY}`,
    `Competition: ${Math.round(b.competition)}/${SCORE_WEIGHTS.COMPETITION}`,
    `Recency: ${Math.round(b.recency)}/${SCORE_WEIGHTS.RECENCY}`,
    `Invite bonus: ${Math.round(b.inviteBonus)}/${SCORE_WEIGHTS.INVITE_BONUS}`,
  ].join('\n');
}

function formatScamBreakdown(scored: ScoredJob): string {
  const b = scored.scamBreakdown;
  const lines = [
    `Scam risk: ${scored.scamScore}/100`,
    `Payment verified risk: ${b.paymentVerificationRisk}/${SCAM_SCORE_WEIGHTS.PAYMENT_VERIFICATION}`,
    `Spend risk: ${b.spendRisk}/${SCAM_SCORE_WEIGHTS.TOTAL_SPENT}`,
    `Jobs posted risk: ${b.jobsPostedRisk}/${SCAM_SCORE_WEIGHTS.JOBS_POSTED}`,
    `Hire rate risk: ${b.hireRateRisk}/${SCAM_SCORE_WEIGHTS.HIRE_RATE}`,
    `Open jobs risk: ${b.openJobsRisk}/${SCAM_SCORE_WEIGHTS.OPEN_JOBS}`,
    `Total hires risk: ${b.totalHiresRisk}/${SCAM_SCORE_WEIGHTS.TOTAL_HIRES}`,
    `Total active risk: ${b.totalActiveRisk}/${SCAM_SCORE_WEIGHTS.TOTAL_ACTIVE}`,
    `Flags/pattern risk: ${b.contentFlagsRisk}/${SCAM_SCORE_WEIGHTS.CONTENT_FLAGS}`,
  ];

  if (scored.spamFlags.length > 0) {
    lines.push('');
    lines.push('Flags:');
    scored.spamFlags.forEach((flag) => lines.push(`- ${flag.reason}`));
  }

  return lines.join('\n');
}

let tooltipEl: HTMLElement | null = null;

function attachBadgeTooltip(badge: HTMLElement, scored: ScoredJob, content: string): void {
  badge.addEventListener('mouseenter', (e) => showTooltip(e, scored, content));
  badge.addEventListener('mousemove', (e) => moveTooltip(e));
  badge.addEventListener('mouseleave', hideTooltip);
}

function showTooltip(e: MouseEvent, scored: ScoredJob, content?: string): void {
  hideTooltip();
  tooltipEl = document.createElement('div');
  tooltipEl.className = 'uc-score-tooltip';
  tooltipEl.innerHTML = (content ?? `${formatWinBreakdown(scored)}\n\n${formatScamBreakdown(scored)}`).replace(/\n/g, '<br>');
  moveTooltip(e);
  document.body.appendChild(tooltipEl);
}

function moveTooltip(e: MouseEvent): void {
  if (!tooltipEl) return;
  tooltipEl.style.left = `${e.pageX + 12}px`;
  tooltipEl.style.top = `${e.pageY + 12}px`;
}

function hideTooltip(): void {
  tooltipEl?.remove();
  tooltipEl = null;
}

// Dock has been removed — scoring is shown inline on job cards only.
