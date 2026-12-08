# Forge Nova — Feature Registry

The single master list of every feature: what exists, what doesn't, what needs
the owner's external accounts, and **what each one costs to run**. It exists so
that when the owner decides which features belong in which paid plan, and what
the limits are, every feature is already listed in one place with its cost.

**The Tier column is blank on purpose.** Claude never assigns a feature to a
plan or invents a price or a limit. The owner and Claude fill those in
together, after the build.

Plans named by the owner: Free, Plus, Pro, Business, Team, Enterprise. (An
earlier "Max" was a dictation slip for "plans".)

## What "Business OS" means for this codebase

Like a phone OS, the platform is a stable core that other things plug into,
so it can grow every day without the core being rebuilt:

- **Kernel** — login and identity, audit log, the job scheduler, the agent
  guard (permissions), the outbound gateway, and (not yet built) the usage
  meter and the plan/limits engine.
- **System services** — money (invoices, payments, accounting), customers,
  inventory, opportunities, pricing, and the rest of section B.
- **Apps** — agents, anything GENESIS builds, and (later) a marketplace.
- **Permissions** — what an agent may do on its own: autonomy levels, hard
  spend caps, and approval queues. Built (section A, row 12); every module
  that lets an agent act must ask it first.

A new capability is added by: creating a module, registering what it runs
with the scheduler, declaring its cost drivers here, and adding its row here.

## Status legend
- **Built** — code and tests exist on `main`. CI typechecks and runs the full suite on every push; the Actions tab has the real result.
- **Partial** — some of it exists, named gap listed.
- **Not started** — nothing in the repo.
- **Needs external** — the engineering is built; it only works once the owner supplies credentials/accounts (or the end user does, where marked BYOK).

## Cost-driver key
What a feature consumes when it runs, because these are what plans and limits
will be set against: **CPU** (ordinary server work, negligible per use),
**LLM** (tokens through a language model), **GPU** (model inference or
rendering), **VIDEO** (video generation/render minutes), **VOICE** (phone
minutes plus speech-to-text and text-to-speech), **MSG** (email/SMS sends),
**STORE** (file storage and bandwidth), **API** (calls into someone else's
metered service), **NONE** (no meaningful cost).

## A. Features added during this engagement

| # | Feature | Where | Status | External needs | Cost driver | Tier |
|---|---|---|---|---|---|---|
| 1 | Churn save playbook | `customer-health` · `POST /churn/assessments` | Built | none | NONE | |
| 2 | Bundle and upsell generator (BizStack #36) | `pricing` · `GET /pricing/bundles` | Built | none | NONE | |
| 3 | Product concept generator (BizStack #19), 5-signal pricing curve | `products` · `POST /products/concepts/from-opportunity/:id` | Built | none | NONE | |
| 3a | Same, written by the owner's own Hugging Face model, auto-fallback to templates | `products` | Built | Hugging Face endpoint URL + token | GPU / LLM | |
| 4 | Graveyard failure-pattern library (FEAT-007) | `products` · `POST /products/graveyard-check` | Built | none | NONE | |
| 5 | Vendor/supplier risk scorer (FEAT-057) | `purchasing` · `GET /purchasing/suppliers/risk` | Built | none | NONE | |
| 6 | Confidence-band scoring on opportunity scores (FEAT-009) | `opportunities/scoring` | Built | none | NONE | |
| 7 | Personal runway calculator (FEAT-049) | `finance` · `POST /finance/runway` | Built | none | NONE | |
| 8 | Builder bridge to GENESIS: agent / product / website generation | `builder` · `/builder/requests` | Built (Forge Nova side) | GENESIS URL + API key + project id; GENESIS itself still lacks real deploy and conversation editing | GPU / LLM (on GENESIS) | |
| 9 | Durable job scheduler (INT-231) | `scheduler` | Built | none | CPU | |
| 10 | Recurring invoices run automatically every 15 minutes | `recurring` + `scheduler` | Built | none | CPU | |
| 11 | Database migration scripts (`npm run migration:*`) | `apps/api/package.json` | Built | none | NONE | |
| 12 | **Agent guard**: per-category autonomy (suggest / notify / auto, default suggest-only), owner-set monthly spend caps (no cap means no autonomous spending), customer-message review until trusted, irreversible actions always approved by the owner, approval inbox with 7-day expiry, full audit trail (FEAT-012, 013, 017, 056) | `agent-guard` · `/agent-guard/*` | Built (decides and records; the calling module performs the action) | none | NONE | |

Known limit of row 12: the spend-cap check is safe against simultaneous
requests inside one running instance, but two separate instances could still
race; a database-level lock is the follow-up. Nothing calls the guard yet —
the existing agent actions need to be routed through it.

## B. Modules already in the codebase when the audit began

Read in depth and confirmed real: opportunity scanner + scoring, egress
gateway (Twitter/Reddit/Google/Google Trends/GitHub adapters — **API** cost
against each provider's quota), agent engine (command parsing, invoice
drafting, weekly business report, natural-language search), competitor gap
analysis + scan report, price elasticity, product lifecycle + kill/scale/pivot
decision engine, churn scoring + NPS, API keys + webhook dispatch + connector
catalog + MCP tools, cash-flow forecast, recurring invoices.

Registered and wired but **not yet individually verified line by line**:
auth (Google/Facebook login — Needs external), notifications, experiments,
patterns, portfolio, time-budget, geo, seasonal, alerts, regulatory, insights,
blue-ocean, invoices, credit-notes, quotes, accounting, payment-links,
dunning-letters, payments, receipts, expenses, contacts, customer-statements,
budgets, taxes, audit, crm-activities, inventory, egress-universal,
ai-training (**GPU / STORE** when real training runs), system, loyalty,
referrals, birthdays and reviews and dunning-letters and email-campaigns
(**MSG** once a sender is wired), credit-limits, portal, catalog, warehousing,
stock-insights, goods-tracking, websites and content and social
(**STORE**), commerce-feeds.

**Cross-cutting gap:** many of these generate the right message or record
(dunning letters, birthday messages, review requests) but nothing sends it —
no email/SMS provider is wired. Needs external (email/SMS provider accounts).

## C. Not started (from the original spec)

Team and operations: shift scheduling, task management, approval workflows,
internal chat (no realtime infrastructure exists), SOP library, staff
performance, time tracking. E-commerce fulfillment: order management,
shipping rates, label printing, marketplace sync, POS, pick/pack, gift cards,
subscriptions. Sales and outreach agents (cold outreach, lead chaser, upsell
agent). Contract drafter, hiring/job-description writer, meeting-notes to
action items, customer-message translation. Custom agent builder and agent
marketplace. GraphQL API. Gantt and resource scheduling. Voice status line.

## D. New features requested by the owner (not started)

Numbered to continue `docs/FEATURES-BACKLOG.md`. These are the expensive ones,
so the cost driver matters most here.

| # | Feature | Cost driver | Needs external | Tier |
|---|---|---|---|---|
| FEAT-106 | AI video ad generator: idea to script to storyboard to rendered video, sized per platform (vertical, square, wide) | VIDEO, GPU, LLM, STORE | video/GPU render provider | |
| FEAT-107 | AI product photo studio: clean backgrounds, lifestyle scenes, variants (BizStack #22) | GPU, STORE | image-model provider or the owner's own model | |
| FEAT-108 | AI voice agent, inbound: answers the business number, takes orders and bookings, answers questions from the business's own data | VOICE, LLM | telephony + speech-to-text + text-to-speech providers | |
| FEAT-109 | AI voice agent, outbound: payment reminders, appointment confirmations, lead follow-up | VOICE, LLM | same as above | |
| FEAT-110 | Call routing and handoff: the call goes to the right agent or department, or transfers to a human with a summary; every call leaves a transcript and a CRM note | VOICE, LLM | same as above | |
| FEAT-111 | **Usage meter**: every costly action records who, which business, which cost driver and how many units (tokens, GPU seconds, video minutes, call minutes, messages) | CPU | none | |
| FEAT-112 | **Plan and limits engine**: features switched on or off per plan, and quotas, read from a table the owner fills in (no numbers are chosen by Claude) | CPU | none | |
| FEAT-113 | Compute job queue with GPU routing: heavy jobs (video, images, training) wait their turn and are sent to the right provider; builds on the scheduler | CPU (and the GPU it dispatches) | GPU provider | |
| FEAT-114 | **AI call compliance guard** (required part of FEAT-108 to FEAT-110): the AI says it is an AI, recording consent per country, do-not-call lists, permitted calling hours | NONE | none | |

**Build order note:** FEAT-111 (usage meter) and FEAT-112 (plan and limits
engine) must exist before any paid plan can be sold, because without them
there is no way to measure what a customer used or stop them going past a
limit. FEAT-114 must ship with FEAT-108/109/110, not after: many countries
require an AI caller to identify itself and restrict automated calls and
recordings, so it is part of the feature, not an extra.

## E. Backlog progress

Full lists: `docs/FEATURES-BACKLOG.md` (FEAT-001 to FEAT-105) and
`docs/INTEGRATIONS-BACKLOG.md` (INT-206 to INT-272).

Done from the backlog: FEAT-007, FEAT-009, FEAT-012, FEAT-013, FEAT-017,
FEAT-049, FEAT-056, FEAT-057, INT-231 (scheduler). Everything else on both
lists is Not started.

## F. Known deployment prerequisite

Production does not auto-create tables and the repo has no migration files
yet. The scripts now exist (section A, row 11). Still needed: generate the
baseline migration (one-time) so a fresh production database gets all
tables, including `scheduled_jobs`, `build_requests`, `agent_policies`,
`pending_agent_actions` and the new `churn_assessments.playbook` column. The
one-button workflow that generates it could not be pushed because GitHub
needs the owner to grant the connector the "workflow" permission. A
development database created by auto-sync must be dropped and recreated
before running migrations on it.
