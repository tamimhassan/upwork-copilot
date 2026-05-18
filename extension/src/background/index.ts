import type { ExtensionMessage } from '../utils/messaging';
import type { ScoredJob, JobData, ParserHealth } from '@shared/types';
import { DEFAULTS } from '@shared/constants';
import { scoreJob } from '../scorer/engine';
import { detectSpam } from '../scorer/spam';
import {
  getAlertConfig,
  getFeatureFlags,
  addScoredJob,
  getScoredJobs,
  getParserHealth,
  setParserHealth,
  setAuthToken,
  getUserSkills,
  getScoringProfile,
} from '../utils/storage';
import { apiRequest, registerDevice, ApiError } from '../utils/api';

// In-memory badge counter — resets when the service worker restarts (acceptable).
// Badge is cleared when the user opens the popup.
let sessionBadgeCount = 0;

chrome.runtime.onInstalled.addListener(async () => {
  console.log('[Upwork Copilot] Extension installed');
  try {
    const { token } = await registerDevice();
    await setAuthToken(token);
    console.log('[Upwork Copilot] Device registered');
  } catch (err) {
    console.warn('[Upwork Copilot] Backend unavailable, running offline:', err);
  }
});

chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false }).catch(() => {});

chrome.runtime.onMessage.addListener((message: ExtensionMessage, sender, sendResponse) => {
  handleMessage(message, sender).then(sendResponse).catch((err) => {
    console.error('[Upwork Copilot] Message handler error:', err);
    sendResponse({ error: err.message });
  });
  return true;
});

async function handleMessage(
  message: ExtensionMessage,
  sender: chrome.runtime.MessageSender,
): Promise<unknown> {
  switch (message.type) {
    case 'JOBS_EXTRACTED': {
      const jobs = message.payload as JobData[];
      const flags = await getFeatureFlags();
      if (!flags.scoringEnabled) return { scored: [] };

      const userSkills = await getUserSkills();
      const scoringProfile = await getScoringProfile();
      const scored: ScoredJob[] = jobs.map((job) => {
        const spamFlags = flags.spamDetectionEnabled ? detectSpam(job) : [];
        return scoreJob(job, userSkills, spamFlags, scoringProfile);
      });

      for (const s of scored) {
        await addScoredJob(s);
      }

      await checkAlerts(scored, sender);
      return { scored };
    }

    case 'GENERATE_DRAFT': {
      const { jobData } = message.payload as { jobData: JobData };
      const flags = await getFeatureFlags();
      if (!flags.draftingEnabled) {
        return { error: 'Drafting is currently disabled' };
      }
      try {
        const result = await apiRequest<{ draft: string }>('/drafts/generate', {
          method: 'POST',
          body: { job: jobData },
        });
        return result;
      } catch (err) {
        if (err instanceof ApiError) {
          return { error: `Draft generation failed: ${err.body}` };
        }
        return { error: 'Draft generation unavailable (backend offline)' };
      }
    }

    case 'GET_FEATURE_FLAGS':
      return await getFeatureFlags();

    case 'GET_PARSER_HEALTH':
      return await getParserHealth();

    case 'GET_SCORED_JOBS':
      return await getScoredJobs();

    case 'PARSER_HEALTH_REPORT': {
      const health = message.payload as ParserHealth;
      await setParserHealth(health);
      return { ok: true };
    }

    case 'OPEN_SIDEPANEL': {
      const tab = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab[0]?.id) {
        await chrome.sidePanel.open({ tabId: tab[0].id });
      }
      return { ok: true };
    }

    case 'CLEAR_BADGE': {
      sessionBadgeCount = 0;
      chrome.action.setBadgeText({ text: '' });
      return { ok: true };
    }

    default:
      return { error: `Unknown message type: ${message.type}` };
  }
}

async function checkAlerts(scored: ScoredJob[], sender?: chrome.runtime.MessageSender): Promise<boolean> {
  const config = await getAlertConfig();
  const flags = await getFeatureFlags();
  if (!flags.alertsEnabled) return false;

  let anyAlerted = false;

  for (const s of scored) {
    if (s.isSpam || s.scamScore >= DEFAULTS.SCAM_SCORE_THRESHOLD) continue;
    if (s.winScore >= config.scoreThreshold) {
      anyAlerted = true;

      // Increment badge counter (instant visual cue on extension icon)
      sessionBadgeCount++;
      chrome.action.setBadgeText({ text: sessionBadgeCount.toString() });
      chrome.action.setBadgeBackgroundColor({ color: '#14a800' });

      if (config.enableDesktopNotifications) {
        chrome.notifications.create(`job-${s.job.id}`, {
          type: 'basic',
          iconUrl: 'icons/icon128.png',
          title: `Strong Match — Win ${s.winScore}/100`,
          message: s.job.title.slice(0, 100),
          priority: 2,
          // requireInteraction keeps the notification visible for top matches
          ...(s.winScore >= 75 ? { requireInteraction: true } : {}),
        });
      }
    }
  }

  // Play sound in the content script tab if the user enabled it
  if (anyAlerted && config.enableSound && sender?.tab?.id) {
    chrome.tabs.sendMessage(sender.tab.id, { type: 'PLAY_ALERT_SOUND' }).catch(() => {});
  }

  return anyAlerted;
}

chrome.notifications.onClicked.addListener((notificationId) => {
  if (notificationId.startsWith('job-')) {
    const jobId = notificationId.replace('job-', '');
    chrome.tabs.create({ url: `https://www.upwork.com/jobs/${jobId}` });
  }
});
