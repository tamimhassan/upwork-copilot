# Upwork Copilot - V1 Build Plan

## Product Summary

Chrome extension + lightweight backend that helps freelancers discover good Upwork jobs faster, filter out spam, and draft strong proposals before competitors respond.

## Architecture

```
Upwork page (browser)
  |
  v
Content Script (extractor + overlay)
  |
  v
Extension Service Worker (background)
  |  - orchestrates scoring
  |  - manages alerts
  |  - handles auth with backend
  v
Backend API (Node/Express)
  |
  +-- Encrypted Profile Vault (Postgres + pgcrypto)
  +-- Scoring History + Notification Log
  +-- Draft Generation Service (OpenAI API)
  +-- Feature Flags / Kill Switches
```

## Trust Boundary

The browser is the ONLY component that touches authenticated Upwork pages. The backend never stores or replays Upwork session cookies. Job data is normalized in the browser and sent as structured JSON to the backend.

## V1 Scope (Reduced)

### In Scope

1. **Job Extractor** - Content script parses Upwork search/job pages into structured data
2. **Parser Health System** - Fail-closed: disables features + shows warning when selectors break
3. **Deterministic Scorer** - Weighted scoring from explicit signals (budget, client history, verification, skills match)
4. **Spam Detector** - Rule-based spam/scam detection with explainable flags
5. **Optional AI Explanation** - LLM explains score reasoning on demand
6. **In-Page Overlay** - Scores, spam badges, and draft actions injected into Upwork pages
7. **Alert System** - Desktop notifications for high-score jobs; alert history in side panel
8. **Encrypted Profile Vault** - User resume/positioning stored encrypted on backend, synced across devices
9. **On-Demand Proposal Drafts** - User clicks "Draft Proposal" -> backend generates using profile + job context
10. **Feature Flags** - Per-feature kill switches; private beta gating
11. **Extension Popup** - Quick settings, connection status, score threshold config
12. **Side Panel** - Alert feed, job history, draft history

### Out of Scope (Deferred)

- Auto-bidding / auto-submit
- Custom filter builder UI
- Backend-managed Upwork polling
- Public Chrome Web Store launch
- Analytics dashboard
- Multi-persona proposal memory

## Tech Stack

| Component | Technology |
|-----------|-----------|
| Extension | Chrome MV3, TypeScript, Webpack |
| Overlay UI | Preact (lightweight, ~3KB) |
| Backend | Node.js, Express, TypeScript |
| Database | PostgreSQL + Prisma ORM |
| Encryption | pgcrypto (server-side) + AES-256-GCM |
| AI | OpenAI GPT-4o-mini for drafts |
| Auth | JWT + extension-generated device tokens |
| Notifications | Chrome notifications API + service worker |

## Data Flow

```
User opens Upwork search/job page
  |
  v
Content script fires on URL match
  |
  v
Extractor parses DOM -> structured JobData
  |
  +-- Parser health check: selectors valid?
  |     NO -> show warning banner, disable scoring
  |     YES -> continue
  |
  v
Scorer runs locally (deterministic weights)
  |
  v
Score + job data sent to service worker
  |
  v
Service worker:
  +-- Store in local history
  +-- Check against alert threshold
  |     ABOVE -> fire desktop notification
  +-- Send to backend for persistence
  |
  v
Overlay renders: score badge, spam flag, "Draft Proposal" button
  |
  v
User clicks "Draft Proposal"
  |
  v
Extension sends job data + profile context to backend
  |
  v
Backend generates proposal draft via OpenAI
  |
  v
Draft returned -> overlay shows editable draft
  |
  v
User copies/edits and submits manually on Upwork
```

## Scoring Model

Deterministic weighted scoring (0-100):

| Signal | Weight | Source |
|--------|--------|--------|
| Budget range match | 20 | Job listing |
| Client payment verified | 15 | Client badge |
| Client total spend | 15 | Client profile |
| Client hire rate | 10 | Client stats |
| Skills match | 15 | Job tags vs user profile |
| Job description quality | 10 | Length, specificity heuristics |
| Posting recency | 10 | Timestamp |
| Invite-only bonus | 5 | Job type flag |

Spam signals (any triggers spam flag):
- Budget unrealistically low (<$5/hr or <$20 fixed)
- "Send samples to email" pattern
- Excessive all-caps
- Unverified client + zero spend + vague description
- Known scam keyword patterns

## Parser Health System

```
On every extraction attempt:
  1. Check VERSION_SIGNATURE (hash of expected DOM structure)
  2. Required fields: title, budget, client info, description
  3. If any required selector returns null:
     -> Set PARSER_HEALTH = DEGRADED
     -> Disable scoring for this page type
     -> Show yellow warning banner in overlay
     -> Log: { page_type, failed_selectors, timestamp, url }
  4. If >50% selectors fail:
     -> Set PARSER_HEALTH = BROKEN
     -> Disable all overlay features
     -> Show red warning banner
     -> Send health report to backend (anonymized)
```

## Security

- No Upwork cookies leave the browser
- Profile data encrypted at rest (AES-256-GCM)
- JWT tokens with 24h expiry, refresh via device token
- All backend endpoints require auth except health check
- Rate limiting on draft generation (10/hour default)
- CSP headers on all responses
- Input sanitization on all job data before storage

## Rollout

1. Developer-only testing (load unpacked)
2. Private beta: invite codes, 10-20 users
3. Feature flags gate: overlay, alerts, drafts independently
4. Kill switches: instant disable per feature via backend config
5. Parser health dashboard for monitoring extraction stability

## Implementation Order

1. Extension shell (manifest, service worker, content script skeleton)
2. Extractor + parser health system
3. Scorer + spam detector
4. In-page overlay (Preact)
5. Backend API + auth + database
6. Encrypted profile vault
7. Proposal draft generation
8. Alert/notification system
9. Feature flags + kill switches
10. End-to-end wiring + testing
