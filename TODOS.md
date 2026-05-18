# Upwork Copilot - TODOS

## Deferred from V1 (Roadmap)

### P2: Auto-Bidding System
- **What:** Rule-based or AI-assisted bid submission after a job passes score thresholds
- **Why:** Biggest automation lever; compresses response time dramatically
- **Blocked by:** Stable extractor, audit logs, per-action safeguards, budget controls, clean beta metrics
- **Effort:** L human / M with AI
- **Risk:** Account ban, trust, observability, kill-switch burden

### P3: Custom Filter Builder
- **What:** First-party search/filter builder with saved presets and weighting
- **Why:** More control over job discovery than native Upwork filters
- **Blocked by:** Stable job ingestion, clear scoring model, evidence users are bottlenecked by filtering
- **Effort:** M human / S with AI

### P3: Analytics Dashboard
- **What:** Win rate tracking, proposal performance, scoring accuracy metrics
- **Why:** Helps users tune their profile and understand what works
- **Blocked by:** Enough proposal + outcome data from beta users

### P3: Multi-Persona Proposal Memory
- **What:** Multiple positioning profiles for different job types
- **Why:** Freelancers often serve different markets with different pitches
- **Blocked by:** Profile vault stability, user feedback on draft quality

### P4: Backend-Managed Polling
- **What:** Server-side Upwork polling for true 24/7 alerts
- **Why:** Alerts when browser is closed
- **Risk:** Highest security/compliance burden; stores user sessions server-side

## V1 Implementation Checklist

- [ ] MV3 extension manifest + service worker
- [ ] Content script URL matching + injection
- [ ] Job search page extractor
- [ ] Job detail page extractor
- [ ] Parser health monitoring system
- [ ] Deterministic scoring engine
- [ ] Spam detection rules
- [ ] In-page overlay (score badges, spam flags)
- [ ] Overlay draft button + panel
- [ ] Backend Express server + TypeScript config
- [ ] PostgreSQL schema + Prisma setup
- [ ] JWT auth + device token flow
- [ ] Encrypted profile vault CRUD
- [ ] Draft generation endpoint (OpenAI)
- [ ] Alert threshold configuration
- [ ] Desktop notification triggers
- [ ] Side panel alert feed
- [ ] Extension popup (settings)
- [ ] Feature flags system
- [ ] Kill switch endpoints
- [ ] Rate limiting middleware
- [ ] Parser health reporting endpoint
- [ ] End-to-end integration testing

## Immediate Setup Follow-Ups

- [ ] Add a valid OPENAI_API_KEY in [backend/.env](backend/.env) to enable proposal draft generation
- [ ] Load the unpacked extension from [extension/dist](extension/dist) in Chrome and verify scoring + overlay on Upwork
