# Forge Nova — Feature Registry

The single master list of every feature: what exists, what doesn't, what needs
the owner's external accounts, and **what each one costs to run**. It exists so
that when the owner decides which features belong in which paid plan, and what
the limits are, every feature is already listed in one place with its cost.

**The Tier column is blank on purpose.** Claude never assigns a feature to a
plan or invents a price or a limit. The owner and Claude fill those in
together, after the build.

Plans named by the owner (details in `PLANS-AND-LIMITS.md`): Plus, Pro, Max,
Ultra (one person each, higher allowance as you go up), Studio (up to three
people), Business Plus, Business Pro and Enterprise (groups). Free was named
earlier and is assumed to remain. The owner said the list is an example with
more to come.

## What "Business OS" means for this codebase

Like a phone OS, the platform is a stable core that other things plug into,
and it must adapt to every kind of business (physical, digital, service,
shipping, tracking) without being rebuilt. How it adapts, and the catalogue of
industry packs, is in `ADAPTABLE-OS.md`.

- **Kernel** — login and identity, organizations and members (foundation
  built), audit log, the job scheduler, the agent guard (permissions), plan
  tables with seat and allowance rules, the usage meter, the outbound
  gateway, and (not yet built) the event bus.
- **System services** — money (invoices, payments, accounting), customers,
  inventory, opportunities, pricing, and the rest of section B.
- **Capabilities and industry packs** — switchable abilities and ready-made
  bundles per kind of business (section G).
- **Apps** — agents, anything GENESIS builds, and (later) a marketplace.
- **Permissions** — what an agent may do on its own: autonomy levels, hard
  spend caps, and approval queues. Built (section A, row 12); every module
  that lets an agent act must ask it first.

A new capability is added by: creating a module, registering what it runs
with the scheduler, declaring its cost drivers here, asking the usage meter
before anything costly, and adding its row here.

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
| 12 | **Agent guard**: per-category autonomy (suggest / notify / auto, default suggest-only), owner-set monthly spend caps, customer-message review until trusted, irreversible actions always approved by the owner, approval inbox with 7-day expiry, audit trail (FEAT-012, 013, 017, 056) | `agent-guard` · `/agent-guard/*` | Built (decides and records; the calling module performs the action) | none | NONE | |
| 13 | **Plan, seat and usage rules** (FEAT-112): is a feature on, can another person join (1 person, 3 people, groups), is there allowance left, what happens at the limit, overage counted, plan-table validator. Contains no plan data | `plans/engine/entitlements.ts` | Built | none | NONE | |
| 14 | **Tenancy foundation** (FEAT-127, partial): organizations, businesses with a profile, members and roles (owner, admin, staff, accountant, viewer), strict rank rule, owner cannot be removed, add a member by email with the plan's seat limit enforced, other customers' organizations never revealed | `tenancy` · `/organizations/*` | Partial: see limits below | none | NONE | |
| 15 | **Plan tables and owner back-office**: define plans (seats, features, allowances, what happens at each limit) and put an organization on one; platform admin only, by verified email | `plans` · `/platform/plans`, `/platform/organizations/:id/plan` | Built (no screen; plan data is the owner's to enter) | `PLATFORM_ADMIN_EMAILS` setting | NONE | |
| 16 | **Usage meter** (FEAT-111): checks the plan before costly work, records usage per organization, business, driver and feature, counts overage, monthly summary for owner/admin. Clients cannot report their own usage | `metering` · `GET /organizations/:orgId/usage` | Built (no feature calls it yet) | none | CPU | |

Known limits:
- Row 12: the spend-cap check is safe against simultaneous requests inside one
  running instance, but two separate instances could still race (a
  database-level lock is the follow-up), and nothing calls the guard yet.
- Row 14: not built: ownership transfer; inviting someone without an account
  (needs an email sender); a cap on how many businesses a plan allows. **The
  ~85 older tables are still owned by a user, not a business.** The plan is
  additive: each user gets a default organization and business, then modules
  move from user to business one at a time, each with its own migration and
  tests.
- Row 15: no billing provider, so plans are assigned by hand. Whether an
  account can currently reach "verified email" without an email sender has
  not been checked.
- Row 16: the same two-instance race as row 12; the monthly total is summed
  from raw events each time (fine at modest volume); the SQL that sums it is
  not exercised by the tests. **No existing feature calls the meter yet**, so
  nothing is limited in practice until each costly module is routed through it.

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

## D. New features requested by the owner

Numbered to continue `docs/FEATURES-BACKLOG.md`. These are the expensive ones,
so the cost driver matters most here.

| # | Feature | Cost driver | Needs external | Tier |
|---|---|---|---|---|
| FEAT-106 | AI video ad generator: idea to script to storyboard to rendered video, sized per platform (vertical, square, wide). Not started | VIDEO, GPU, LLM, STORE | video/GPU render provider | |
| FEAT-107 | AI product photo studio: clean backgrounds, lifestyle scenes, variants (BizStack #22). Not started | GPU, STORE | image-model provider or the owner's own model | |
| FEAT-108 | AI voice agent, inbound: answers the business number, takes orders and bookings, answers questions from the business's own data. Not started | VOICE, LLM | telephony + speech-to-text + text-to-speech providers | |
| FEAT-109 | AI voice agent, outbound: payment reminders, appointment confirmations, lead follow-up. Not started | VOICE, LLM | same as above | |
| FEAT-110 | Call routing and handoff to the right agent, department or a human with a summary; transcript and CRM note per call. Not started | VOICE, LLM | same as above | |
| FEAT-111 | **Usage meter** — built (section A row 16) | CPU | none | |
| FEAT-112 | **Plan and limits engine** — built (section A rows 13 and 15) | CPU | none | |
| FEAT-113 | Compute job queue with GPU routing: heavy jobs wait their turn and are sent to the right provider; builds on the scheduler. Not started | CPU (and the GPU it dispatches) | GPU provider | |
| FEAT-114 | **AI call compliance guard** (required part of FEAT-108 to FEAT-110): the AI says it is an AI, recording consent per country, do-not-call lists, permitted calling hours. Not started | NONE | none | |

**Build order note:** FEAT-114 must ship with FEAT-108/109/110, not after:
many countries require an AI caller to identify itself and restrict automated
calls and recordings. Every costly feature above must call the usage meter.

## G. The adaptable Business OS

Requested by the owner: the platform must fit every form of business, physical
or digital, the way one phone OS fits every phone. Design and the full
industry-pack catalogue are in `ADAPTABLE-OS.md`.

| # | Feature | Status | Cost driver | Needs external | Tier |
|---|---|---|---|---|---|
| FEAT-115 | Business profile and capability switches: type, industry, countries, currencies, languages, locations; every capability on or off per business | Partial: the business profile exists; capability switches, languages and locations do not | CPU | none | |
| FEAT-116 | Industry packs: ready-made bundles (21 listed in `ADAPTABLE-OS.md`) | Not started | CPU | per pack | |
| FEAT-117 | Custom fields on any record, no code | Not started | CPU | none | |
| FEAT-118 | Custom record types (e.g. "vessel", "kiln batch") | Not started | CPU | none | |
| FEAT-119 | Workflow and rules engine: when X happens do Y, every agent action passing through the agent guard | Not started | CPU | none | |
| FEAT-120 | Template library per industry and country: documents, forms, checklists, procedures, starting chart of accounts | Not started | STORE | none | |
| FEAT-121 | Units and measures, multi-location stock, multi-currency, tax and language | Not started | CPU | none | |
| FEAT-122 | **Tracking and telemetry hub**: parcels, freight and vessels, flights, road vehicles, assets, satellite trackers, cold-chain sensors; live map, geofences, delay prediction, alerts, proof of delivery, automatic order and stock updates | Not started | API, MSG, STORE | a tracking/data provider per source (or managed by the platform) | |
| FEAT-123 | **Managed versus bring-your-own connectors** | Not started | API (metered when managed) | provider accounts | |
| FEAT-124 | Compliance packs per industry and country (templates and reminders, not legal advice) | Not started | NONE | none | |
| FEAT-125 | Event bus: something happens and the rules and agents that care wake up | Not started | CPU | none | |
| FEAT-126 | App manifest and install: apps declare the data they read, what they may spend and their cost drivers | Not started | CPU | none | |
| FEAT-127 | **Tenancy**: every table owned by a business, not a person | Partial: foundation built (section A row 14); older tables not yet moved | CPU | none | |
| FEAT-128 | Connector framework: sign-in flow, encrypted token storage, scheduled syncs, normalised data — the "drivers" of the OS | Not started | API | provider accounts | |

## E. Backlog progress

Full lists: `docs/FEATURES-BACKLOG.md` (FEAT-001 to FEAT-105) and
`docs/INTEGRATIONS-BACKLOG.md` (INT-206 to INT-272).

Done from the backlog: FEAT-007, FEAT-009, FEAT-012, FEAT-013, FEAT-017,
FEAT-049, FEAT-056, FEAT-057, INT-231 (scheduler). Everything else on both
lists is Not started.

## F. Known deployment prerequisite

Production does not auto-create tables and the repo has no migration files
yet. The scripts exist (section A, row 11). Still needed: generate the
baseline migration (one-time) so a fresh production database gets all
tables, including `scheduled_jobs`, `build_requests`, `agent_policies`,
`pending_agent_actions`, `organizations`, `businesses`, `memberships`,
`plans`, `plan_features`, `plan_quotas`, `usage_events` and the new
`churn_assessments.playbook` column. The workflow that generates it is parked
at `docs/ci-templates/generate-migration.yml` and must be moved to
`.github/workflows/` by the owner (the tool that wrote it cannot write
there). A development database created by auto-sync must be dropped and
recreated before running migrations on it.
