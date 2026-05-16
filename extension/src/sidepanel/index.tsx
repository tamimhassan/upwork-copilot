import { render } from 'preact';
import { useState, useEffect } from 'preact/hooks';
import type { ScoredJob } from '@shared/types';
import { getRiskTone, getWinTone, isRiskyJob, isStrongMatch } from '../utils/scored-jobs';
import './styles.css';

function SidePanel() {
  const [jobs, setJobs] = useState<ScoredJob[]>([]);
  const [filter, setFilter] = useState<'all' | 'high' | 'spam'>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadJobs();
    const interval = setInterval(loadJobs, 10000);
    return () => clearInterval(interval);
  }, []);

  async function loadJobs() {
    try {
      const result = await chrome.runtime.sendMessage({ type: 'GET_SCORED_JOBS' }) as ScoredJob[];
      setJobs(result ?? []);
    } catch (err) {
      console.error('Failed to load jobs:', err);
    }
    setLoading(false);
  }

  const filtered = jobs.filter((j) => {
    if (filter === 'high') return isStrongMatch(j);
    if (filter === 'spam') return isRiskyJob(j);
    return true;
  });

  const strongCount = jobs.filter(isStrongMatch).length;
  const spamCount = jobs.filter(isRiskyJob).length;

  return (
    <div className="panel-shell">
      <header className="panel-header">
        <div>
          <p className="panel-kicker">Live Feed</p>
          <h1>Alert Feed</h1>
        </div>
        <div className="panel-metrics">
          <span>{strongCount} winnable</span>
          <span>{spamCount} risky</span>
        </div>
      </header>

      <div className="panel-filters">
        {(['all', 'high', 'spam'] as const).map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`panel-filter-btn ${filter === f ? 'is-active' : ''}`}
          >
            {f === 'all' ? `All (${jobs.length})` : f === 'high' ? `Winnable (${strongCount})` : `Risky (${spamCount})`}
          </button>
        ))}
      </div>

      {loading && <div className="panel-empty">Loading scored jobs...</div>}

      {!loading && filtered.length === 0 && (
        <div className="panel-empty">
          No jobs yet. Browse Upwork to start scoring.
        </div>
      )}

      <div className="panel-list">
        {filtered.map((scored) => (
          <JobCard key={scored.job.id} scored={scored} />
        ))}
      </div>
    </div>
  );
}

function JobCard({ scored }: { scored: ScoredJob }) {
  const winTone = getWinTone(scored.winScore);
  const riskTone = getRiskTone(scored.scamScore);
  const timeAgo = formatTimeAgo(scored.job.extractedAt);
  const isNew = Date.now() - scored.job.extractedAt < 30 * 60 * 1000;

  return (
    <article className={`job-card ${scored.isSpam ? 'is-spam' : ''}`} onClick={() => chrome.tabs.create({ url: scored.job.url })}>
      <div className="job-card-head">
        <div className="job-card-title">
          {isNew && <span className="job-new-badge">NEW</span>}
          {scored.job.title.slice(0, 80)}{scored.job.title.length > 80 ? '...' : ''}
        </div>
        <div className="job-score-stack">
          <span className={`job-score job-score--${winTone}`}>
            Win {scored.winScore}
          </span>
          <span className={`job-score job-score--risk-${riskTone}`}>
            Risk {scored.scamScore}
          </span>
        </div>
      </div>

      <div className="job-meta">
        {scored.job.budget.max !== null && (
          <span>{scored.job.budget.type === 'hourly' ? `$${scored.job.budget.min}-${scored.job.budget.max}/hr` : `$${scored.job.budget.max}`}</span>
        )}
        {scored.job.client.paymentVerified && <span className="job-verified">Verified</span>}
        {scored.job.client.totalSpent > 0 && <span>${formatMoney(scored.job.client.totalSpent)} spent</span>}
        {scored.job.client.openJobs > 0 && <span>{scored.job.client.openJobs} open jobs</span>}
        {scored.job.client.totalHires > 0 && <span>{scored.job.client.totalHires} hires</span>}
        {scored.job.client.totalActive > 0 && <span>{scored.job.client.totalActive} active</span>}
        <span>{timeAgo}</span>
      </div>

      {scored.spamFlags.length > 0 && (
        <div className="job-spam-reasons">
          {scored.spamFlags.map((f, i) => (
            <span key={i}>⚠ {f.reason}{i < scored.spamFlags.length - 1 ? ' · ' : ''}</span>
          ))}
        </div>
      )}

      {scored.job.skills.length > 0 && (
        <div className="job-skill-list">
          {scored.job.skills.slice(0, 5).map((skill) => (
            <span key={skill} className="job-skill-chip">
              {skill}
            </span>
          ))}
        </div>
      )}
    </article>
  );
}

function formatTimeAgo(ts: number): string {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

function formatMoney(amount: number): string {
  if (amount >= 1000000) return `${(amount / 1000000).toFixed(1)}M`;
  if (amount >= 1000) return `${(amount / 1000).toFixed(0)}K`;
  return amount.toString();
}

render(<SidePanel />, document.getElementById('sidepanel-root')!);
