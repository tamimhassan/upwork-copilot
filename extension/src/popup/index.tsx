import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import type { FeatureFlags, AlertConfig, ParserHealth, ScoredJob } from '@shared/types';
import { DEFAULT_SCORING_PROFILE } from '../scorer/profile';
import type { ScoringProfile } from '../scorer/profile';
import { getAlertConfig, setAlertConfig, getFeatureFlags, setFeatureFlags, getUserSkills, setUserSkills, getScoringProfile, setScoringProfile, getScoredJobs } from '../utils/storage';
import { isStrongMatch } from '../utils/scored-jobs';
import './styles.css';

function Popup() {
  const [flags, setFlags] = useState<FeatureFlags | null>(null);
  const [alertConfig, setAlertCfg] = useState<AlertConfig | null>(null);
  const [health, setHealth] = useState<ParserHealth | null>(null);
  const [headline, setHeadline] = useState(DEFAULT_SCORING_PROFILE.headline);
  const [focusTerms, setFocusTerms] = useState(DEFAULT_SCORING_PROFILE.focusTerms.join(', '));
  const [skills, setSkills] = useState(DEFAULT_SCORING_PROFILE.skills.join(', '));
  const [hourlyRate, setHourlyRate] = useState(DEFAULT_SCORING_PROFILE.hourlyRate);
  const [expLevel, setExpLevel] = useState<ScoringProfile['experienceLevel']>(DEFAULT_SCORING_PROFILE.experienceLevel);
  const [saved, setSaved] = useState(false);
  const [recentJobs, setRecentJobs] = useState<ScoredJob[]>([]);

  useEffect(() => {
    loadState();
  }, []);

  async function loadState() {
    // Clear badge state in the background worker so the next alert starts from zero.
    await chrome.runtime.sendMessage({ type: 'CLEAR_BADGE' });

    const [f, a, h, s, profile, allJobs] = await Promise.all([
      getFeatureFlags(),
      getAlertConfig(),
      chrome.runtime.sendMessage({ type: 'GET_PARSER_HEALTH' }) as Promise<ParserHealth>,
      getUserSkills(),
      getScoringProfile(),
      getScoredJobs(),
    ]);
    setFlags(f);
    setAlertCfg(a);
    setHealth(h);

    // Pre-fill profile. On first install profile is {} — use sensible defaults.
    const isFirstInstall = !profile.headline && !profile.skills?.length;
    if (isFirstInstall) {
      setHeadline(DEFAULT_SCORING_PROFILE.headline);
      setFocusTerms(DEFAULT_SCORING_PROFILE.focusTerms.join(', '));
      setSkills(DEFAULT_SCORING_PROFILE.skills.join(', '));
      setHourlyRate(DEFAULT_SCORING_PROFILE.hourlyRate);
      setExpLevel(DEFAULT_SCORING_PROFILE.experienceLevel);
    } else {
      setHeadline(profile.headline ?? '');
      setFocusTerms((profile.focusTerms ?? []).join(', '));
      setSkills(s.join(', '));
      if (profile.hourlyRate) setHourlyRate(profile.hourlyRate);
      if (profile.experienceLevel) setExpLevel(profile.experienceLevel);
    }

    // Last 3 strong job matches for the alert feed in popup
    const strong = allJobs.filter(isStrongMatch).slice(0, 3);
    setRecentJobs(strong);
  }

  async function toggleFlag(key: keyof FeatureFlags) {
    if (!flags) return;
    const updated = { ...flags, [key]: !flags[key] };
    setFlags(updated);
    await setFeatureFlags(updated);
  }

  async function updateThreshold(value: number) {
    if (!alertConfig) return;
    const updated = { ...alertConfig, scoreThreshold: value };
    setAlertCfg(updated);
    await setAlertConfig(updated);
  }

  async function saveSkills() {
    const skillList = skills.split(',').map((s) => s.trim()).filter(Boolean);
    const focusList = focusTerms.split(',').map((term) => term.trim()).filter(Boolean);
    await setUserSkills(skillList);
    await setScoringProfile({
      skills: skillList,
      headline: headline.trim(),
      focusTerms: focusList,
      hourlyRate,
      experienceLevel: expLevel,
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  function openSidePanel() {
    chrome.runtime.sendMessage({ type: 'OPEN_SIDEPANEL' });
  }

  if (!flags || !alertConfig) {
    return <div className="popup-loading">Loading your cockpit...</div>;
  }

  const healthTone = health?.status === 'healthy' ? 'good' : health?.status === 'degraded' ? 'warn' : 'bad';
  const healthLabel = health?.status ?? 'unknown';

  return (
    <div className="popup-shell">
      <div className="popup-glow" />
      <header className="popup-header">
        <div>
          <p className="popup-kicker">Freelance Command</p>
          <h1>Upwork Copilot</h1>
        </div>
        <span className={`popup-health popup-health--${healthTone}`}>● {healthLabel}</span>
      </header>

      <section className="popup-card">
        <h2>Your Profile</h2>
        <p>Headline, focus terms, skills, rate, and level used for personalized scoring.</p>
        <div className="popup-fields-stack">
          <input
            className="popup-input"
            type="text"
            value={headline}
            onInput={(e) => setHeadline((e.target as HTMLInputElement).value)}
            placeholder="Full-Stack Developer | React, Next.js, Node.js"
          />
          <input
            className="popup-input"
            type="text"
            value={focusTerms}
            onInput={(e) => setFocusTerms((e.target as HTMLInputElement).value)}
            placeholder="Chrome extensions, AI automation, SaaS MVPs"
          />
          <input
            className="popup-input"
            type="text"
            value={skills}
            onInput={(e) => setSkills((e.target as HTMLInputElement).value)}
            placeholder="React, Node.js, TypeScript..."
          />
        </div>
        <div className="popup-profile-row">
          <label className="popup-field">
            <span>Hourly Rate ($)</span>
            <input
              className="popup-input popup-input--small"
              type="number"
              min={1}
              max={500}
              value={hourlyRate}
              onInput={(e) => setHourlyRate(parseInt((e.target as HTMLInputElement).value, 10) || 30)}
            />
          </label>
          <label className="popup-field">
            <span>Experience</span>
            <select
              className="popup-input popup-input--small"
              value={expLevel}
              onChange={(e) => setExpLevel((e.target as HTMLSelectElement).value as ScoringProfile['experienceLevel'])}
            >
              <option value="entry">Entry</option>
              <option value="intermediate">Intermediate</option>
              <option value="expert">Expert</option>
            </select>
          </label>
        </div>
        <p>Tip: copy your Upwork headline into the first field and your ideal job phrases into the second.</p>
        <button className="popup-btn popup-btn--primary" onClick={saveSkills}>
          {saved ? 'Saved' : 'Save Profile'}
        </button>
      </section>

      <section className="popup-card">
        <div className="popup-section-header">
          <h2>Win Score Threshold</h2>
          <span className="popup-score-pill">{alertConfig.scoreThreshold}</span>
        </div>
        <p>Desktop alerts use the win score. Risky jobs are still blocked by scam scoring.</p>
        <input
          className="popup-range"
          type="range"
          min={0}
          max={100}
          value={alertConfig.scoreThreshold}
          onInput={(e) => updateThreshold(parseInt((e.target as HTMLInputElement).value, 10))}
        />
        <label className="popup-flag-row" style={{ marginTop: '8px' }}>
          <span>Sound alert on strong match</span>
          <input
            type="checkbox"
            checked={alertConfig.enableSound}
            onChange={async () => {
              const updated = { ...alertConfig, enableSound: !alertConfig.enableSound };
              setAlertCfg(updated);
              await setAlertConfig(updated);
            }}
          />
        </label>
      </section>

      {recentJobs.length > 0 && (
        <section className="popup-card">
          <h2>Recent Strong Matches</h2>
          <div className="popup-alerts-list">
            {recentJobs.map((j) => (
              <button
                key={j.job.id}
                className="popup-alert-item"
                onClick={() => chrome.tabs.create({ url: j.job.url })}
              >
                <span className="popup-alert-title">{j.job.title.slice(0, 52)}{j.job.title.length > 52 ? '…' : ''}</span>
                <span className="popup-alert-badge">Win {j.winScore}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="popup-card">
        <h2>Feature Switches</h2>
        <div className="popup-flags">
          {(Object.keys(flags) as (keyof FeatureFlags)[]).map((key) => (
            <label key={key} className="popup-flag-row">
              <span>{formatFlagName(key)}</span>
              <input type="checkbox" checked={flags[key]} onChange={() => toggleFlag(key)} />
            </label>
          ))}
        </div>
      </section>

      <button className="popup-btn popup-btn--ghost" onClick={openSidePanel}>
        Open Alert Feed
      </button>
    </div>
  );
}

function formatFlagName(key: string): string {
  return key
    .replace(/([A-Z])/g, ' $1')
    .replace(/^./, (s) => s.toUpperCase())
    .replace('Enabled', '');
}

render(<Popup />, document.getElementById('popup-root')!);
