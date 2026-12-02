# Generated Features Backlog

**What belongs here:** a native Forge Nova capability — new logic, a new engine, a new screen — that works with zero external accounts. If it needs someone else's API key, it belongs in `docs/INTEGRATIONS-BACKLOG.md` (INT-xxx) instead, not here.

Numbering: FEAT-001 onward. Nothing on this list is built yet.

## H. Intelligence & Opportunity Scanning
- FEAT-001. Opportunity "fatigue" detector — suppresses a niche the scanner keeps surfacing after it's already failed for this owner 3+ times, instead of re-recommending it
- FEAT-002. Cross-portfolio cannibalization check — warns before launching a business that would compete with one the owner already runs
- FEAT-003. Seasonal pre-stocking recommender — tells the owner how many weeks ahead of a detected seasonal spike to start sourcing
- FEAT-004. "Minimum viable hours" estimator — scores an opportunity by owner-hours required per week, weighed against the remaining time budget
- FEAT-005. Idea-to-launch velocity benchmark — compares the owner's current launch speed to their own past ventures
- FEAT-006. Opportunity decay curve — predicts how long a detected opportunity stays open before saturation, not just whether it's good right now
- FEAT-007. "Graveyard" pattern library — searchable record of every killed venture's exact failure reason; new opportunities get auto-checked against it before launch
- FEAT-008. Multi-niche bundling suggester — spots two small running opportunities that could be bundled into one higher-margin offer
- FEAT-009. Confidence-interval scoring — every opportunity score ships with a stated confidence band, not a bare number
- FEAT-010. Dormant-opportunity re-check scheduler — periodically re-scores opportunities the owner passed on, in case conditions changed

## I. Agent & Automation
- FEAT-011. Agent self-audit log — every autonomous decision gets a plain-language "why," viewable later
- FEAT-012. Per-agent autonomy setting — owner sets suggest-only / auto-with-notice / fully-autonomous per agent category, not one global toggle
- FEAT-013. Agent spend-cap enforcement — a hard ceiling enforced in code, not just policy, that an agent cannot cross without sign-off
- FEAT-014. Agent handoff protocol — a structured record when one agent's output feeds another, so the whole chain is traceable later
- FEAT-015. "Explain this decision" button on every agent output — on-demand breakdown of the inputs behind one specific recommendation
- FEAT-016. Agent performance leaderboard per owner — which of the owner's agents earn their keep vs. quietly burn credits
- FEAT-017. Draft-review queue — agent-generated customer-facing messages (dunning letters, review responses) queue for approval until that category is marked trusted
- FEAT-018. Agent rollback — undo the last N autonomous actions, with a dry-run preview before confirming
- FEAT-019. Cross-agent conflict detector — flags two agents about to take contradictory actions on the same business
- FEAT-020. Per-business "off switch" — freeze every agent for one specific micro-business instantly, without touching the others

## J. Multi-Business Orchestration (the core differentiator)
- FEAT-021. Portfolio-wide command bar — bulk commands like "pause every business with negative margin this month"
- FEAT-022. Cross-business resource pooling — share one supplier relationship, ad budget, or staff-hour pool across several of the owner's businesses
- FEAT-023. Portfolio heat-map view — every active business on one screen, colored by health score
- FEAT-024. Business lifecycle stage tagging — auto-classifies each business as launch/growth/mature/decline/sunset, changing what the dashboard surfaces
- FEAT-025. Capital reallocation suggester — recommends moving budget from a declining business to a growing one, with the math shown
- FEAT-026. "Franchise this" detector — flags when a business is stable/profitable enough to be worth templating into a new niche or geography
- FEAT-027. Cross-business time-conflict detector — warns when the owner's own attention is double-booked across businesses
- FEAT-028. Shared-customer detector — flags the same customer appearing across two of the owner's businesses, for cross-sell/bundling
- FEAT-029. Portfolio-wide period close — close the books on every business at once at month/quarter end
- FEAT-030. Business incubation sandbox — test an opportunity with a fake storefront and zero real transactions before committing capital
- FEAT-031. Exit/sale readiness scorer — rates how sellable a business is right now, for an owner who wants to flip rather than run it
- FEAT-032. Portfolio concentration warning — flags when too many active businesses depend on the same trend or supplier

## K. Monetization & Pricing Engine
- FEAT-033. Usage-to-cost shadow pricing — simulates what a new paid feature would have cost the existing user base last month, before it ships
- FEAT-034. Per-feature margin dashboard — which platform features are actually profitable to run, independent of which tier they end up in
- FEAT-035. Credit-burn forecaster — projects when a user runs out of credits from their actual usage trend, not a static allowance
- FEAT-036. "Cost to serve" per business — rolls up compute/storage/third-party-API cost per micro-business the platform runs
- FEAT-037. Dynamic free-tier ceiling — adjusts the free allowance as overall platform margins move, instead of a number that goes stale
- FEAT-038. Grandfathering engine — a pricing change applies to new signups only while existing users keep their old terms, tracked automatically
- FEAT-039. Referral-to-revenue attribution — ties one referral through to the lifetime revenue it generated, not just the signup
- FEAT-040. Win-back offer engine — auto-detects a churned paying user and generates a tailored win-back offer (separate from the churn-scoring engine already built)
- FEAT-041. Price-test sandbox — runs two prices for the same feature across two cohorts and compares conversion, with guardrails against ever testing on existing paying users without consent

## L. Owner Experience & Productivity
- FEAT-042. Morning portfolio briefing — one daily digest across every business, prioritized by what actually needs attention today
- FEAT-043. "What changed overnight" diff view — one screen showing everything autonomous agents did while the owner slept
- FEAT-044. Decision-fatigue tracker — counts approval-gate decisions per day, flags when it's trending toward burnout
- FEAT-045. Skill-gap-to-course matcher — ties the planned skill-gap detector to specific short lessons, not just a flag
- FEAT-046. In-app voice-command portfolio control — speak a command, get it routed to the right business/agent (no phone system needed, distinct from the telephony integration)
- FEAT-047. "If I stopped today" snapshot — shows what would happen to each business with zero owner action for 30 days
- FEAT-048. Focus mode — temporarily hides every business except the one being worked on
- FEAT-049. Personal runway calculator — given personal expenses + portfolio net income, shows how many months of runway the current mix supports
- FEAT-050. Weekly retrospective prompt — short structured reflection auto-populated with that week's real numbers

## M. Trust, Risk & Governance
- FEAT-051. Autonomous-action reserve fund — a small automatic per-business reserve to cover costs from an agent mistake, separate from general accounting
- FEAT-052. Pre-launch compliance checklist generator — auto-built from the regulatory-risk data already scanned, before a business's first sale
- FEAT-053. "Explain to a regulator" export — one-click export of a business's full decision trail for a given period
- FEAT-054. Data-minimization auditor — periodically flags customer data the platform holds that no active feature actually uses
- FEAT-055. Kill-switch audit trail — permanent record of exactly why the autonomy engine killed a business, for pattern review later
- FEAT-056. Dual-control for irreversible actions — a second confirmation step for closing a business or issuing a large refund, configurable per owner risk tolerance
- FEAT-057. Vendor/supplier risk scorer — flags single-sourced supply as a continuity risk

## N. Retention & Community
- FEAT-058. Anonymized owner cohort benchmarking — "owners running similar businesses typically do X," with no individual owner's numbers exposed
- FEAT-059. Milestone celebration engine — recognizes real portfolio milestones without being saccharine about it
- FEAT-060. Build-in-public export — a shareable progress snapshot pulling only the numbers the owner explicitly chooses to share
- FEAT-061. Opt-in mentor matching — pairs an owner with a more experienced one running a similar business category
- FEAT-062. Template-sharing marketplace between owners — publish a working business configuration (not code) for others to clone, with attribution and optional revenue share

## O. Analytics & Reporting
- FEAT-063. Attention-to-outcome correlation report — which time investments actually correlated with revenue vs. busywork
- FEAT-064. Counterfactual reporting — "this business made $X; a similar one the scanner considered but you skipped would likely have made $Y," using the historical pattern library
- FEAT-065. Cross-business trend detection — spots a trend emerging across several of the owner's businesses before it's obvious in any one
- FEAT-066. Plain-language anomaly explainer — auto-generates a one-paragraph explanation whenever the existing anomaly-alert engine fires
- FEAT-067. Report half-life tracker — flags which recurring reports the owner has stopped opening, as a signal to retire or redesign them

---

## Batch 2 — Frontier (built for where this is heading, not just where it is)

The brief for this batch: assume AI agents stop being tools people operate one at a time and start being economic actors that transact with each other directly — agent-to-agent deals, agent-held wallets, agent reputations — because that shift is already visibly starting and a platform that runs dozens of autonomous micro-businesses per owner is exactly the kind of system that gets pulled into it first. These are reasoned bets on that direction, not science fiction; each one is something a 2030s version of this platform plausibly needs, and several are things a competitor won't have because nobody else runs the micro-business-portfolio model this platform does.

### P. Agent-to-Agent Commerce
- FEAT-068. Agent-to-agent negotiation protocol — one owner's AI agent transacts directly with another owner's AI agent (price, bulk terms) with no human present on either side, bounded by hard spend caps on both
- FEAT-069. Machine-payable micro-invoices — an invoice addressed to another agent's wallet, settled instantly below an owner-set ceiling with no human approval step
- FEAT-070. Portable agent reputation ledger — a trust score for the owner's own agents built from completed-without-incident transaction history, checkable by other owners' agents before they trade
- FEAT-071. Standing-offer marketplace between agents — "I'll buy X units of Y under $Z," auto-filled by a matching agent on the other side, no listing ever browsed by a human

### Q. Post-Labor Economics for the Owner
- FEAT-072. Attention-per-dollar tracker — tracks how much owner time each dollar of portfolio revenue still actually requires, so the owner can watch their own labor curve bend down over time as autonomy increases
- FEAT-073. Guaranteed-floor mode — a safety setting that keeps a minimum number of businesses fully human-reviewed even as autonomy rises elsewhere, so the owner never loses all hands-on contact with the portfolio
- FEAT-074. Succession packet generator — auto-compiles, and keeps current automatically, everything a successor (hired manager, heir, buyer) would need to take over one specific business

### R. Synthetic & Decentralized Data
- FEAT-075. Synthetic customer cohort simulator — stress-tests pricing and messaging against a statistically plausible fake customer base before touching any real one
- FEAT-076. Verifiable provenance tag on AI-generated content — every agent-written description, image, or document carries a tamper-evident record of which agent/model made it and when, for the owner's own audit trail and for marketplaces that will start requiring this disclosure
- FEAT-077. Federated pattern learning across owners (opt-in, anonymized) — the existing "graveyard" failure-pattern library (FEAT-007) can optionally draw on anonymized outcomes from consenting owners too, never exposing whose data it came from

### S. Programmable Money & Autonomous Treasury
- FEAT-078. Programmable payment floor rules — "never let any business's balance drop below $X without an automatic pause," enforced at the money-movement level, not a dashboard warning that can be ignored
- FEAT-079. Autonomous treasury sweep — idle cash in a flat month moves itself into a higher-yield account and back out the moment a business needs it, inside owner-set risk bounds
- FEAT-080. Stablecoin settlement rail as a first-class option — for owners and customers in high-inflation currencies, settle in a stable unit of account without the owner having to think in crypto terms day to day

### T. Ambient & Zero-Interface Commerce
- FEAT-081. Ambient reorder — a repeat customer's own agent reorders from the owner's business with no screen touched on either side, inside limits the owner pre-approved
- FEAT-082. Voice-only full business launch — idea to first sale through one spoken conversation, no screen touched
- FEAT-083. Presence-aware pricing experiments — a willingness-to-pay test driven by genuinely anonymous aggregate demand signals, not individual tracking and not a fixed A/B split

### U. Climate & Resource-Aware Operations
- FEAT-084. Carbon-aware scheduling — times shipping/production batches to lower-carbon-intensity windows where it costs nothing extra, offered, never forced
- FEAT-085. Circular-resale integration point — when a physical product reaches end of life, the business offers buy-back or resale instead of only ever selling new units — a second revenue line on the same product

### V. Long-Horizon Portfolio Intelligence
- FEAT-086. Multi-decade venture memory — distinct from the per-venture "graveyard" library, tracks the owner's entire career on the platform to spot which *types* of ventures this specific owner tends to succeed or fail at, over years
- FEAT-087. "First mover" alert — flags the rare case where the opportunity scanner finds genuinely zero existing competition alongside rising demand signal, called out as distinct from ordinary opportunity scoring
- FEAT-088. Regulatory-horizon watch — tracks pending, not-yet-enacted regulation affecting a specific business category, so an owner can get ahead of a rule change instead of reacting after it lands

---

## Batch 3 — Deep-horizon (bold, but every one still buildable in code today)

The brief for this batch: push further out — closer to decades than years — while holding the one real constraint: every item still has to be something that runs as software, no hardware, no physics breakthroughs assumed. Where a trend (agent-to-agent commerce, decentralized identity, compute scarcity) is already visible today, these extend it further rather than inventing a new one from nothing.

### W. Autonomous Invention & Machine R&D
- FEAT-089. Autonomous R&D agent — invents new product variants by recombining elements of the owner's own past successful products, scored against the opportunity engine before a single unit is made
- FEAT-090. Self-proposing business logic — a business's pricing/ops rules can propose edited versions of themselves based on what actually worked, surfaced behind the existing human-approval gates, never auto-applied silently

### X. Swarm & Collective Intelligence
- FEAT-091. Swarm pricing consensus — many of the platform's businesses in the same micro-niche anonymously pool price-response data so any one owner's elasticity estimate (FEAT built on the existing engine) gets confident faster, without ever revealing whose data contributed
- FEAT-092. Collective opportunity triangulation — the opportunity scanner cross-references what many owners are independently trying right now to spot an emerging category before any single owner's own data would show it

### Y. Agent Personhood & Continuity
- FEAT-093. Agent authority registry — a per-agent record of exactly what it was delegated, by whom, and when, built now so it's ready the day any jurisdiction asks who's accountable for an autonomous agent's contract
- FEAT-094. Owner continuity plan ("agent will") — what happens to an owner's fleet of agents and businesses if the owner becomes unreachable long-term, specified in advance rather than improvised after the fact
- FEAT-095. Universal basic agent allowance — a small automatic compute/credit reserve for every newly spun-up business, so a brand-new venture isn't starved of its own agents' help in its first days

### Z. Biological & Perishable Resource Ledgers
- FEAT-096. Perishable-resource decay ledger — real-time shelf-life tracking for any business dealing in living or perishable goods (food, plants, cultures), pricing markdowns on an actual measured decay curve instead of a guessed schedule
- FEAT-097. Engineered-goods disclosure tag — for businesses eventually selling lab-grown or engineered products, a disclosure record ready before any regulator requires one

### AA. Simulation-First Operations
- FEAT-098. Full-portfolio shadow twin — a running simulated copy of the owner's entire portfolio that any major decision gets tried on first, against real historical data, before it's allowed to touch the real businesses
- FEAT-099. "What would a decade from now do" stress test — runs the pattern library forward against long-range trend data to pressure-test whether today's business survives ten years, not just one quarter

### AB. Deep-Time Continuity
- FEAT-100. Multi-generational transfer ledger — when a business or portfolio changes hands (sold, inherited, merged into another owner's), its full decision history and pattern library transfers with it instead of the new owner starting cold
- FEAT-101. Agent compute-footprint ledger — tracks the real compute cost of running each agent over its lifetime, not just money spent, so a future compute-scarce world already has the data to optimize against

### AC. Resilience & Portability
- FEAT-102. Offline-resilient edge mode — a business keeps its core agents running on local cached data if connectivity drops, syncing back up once reconnected — useful today for unreliable-connectivity regions, and for any more decentralized infrastructure later
- FEAT-103. Portable, verifiable owner identity anchor — ownership proofs for a business are portable and independently verifiable outside this platform, so provenance survives even if a given host or provider disappears
- FEAT-104. Swappable optimization core — the capital-allocation and bundle-pricing engines are structured so their internal search step can be swapped for a different optimizer (including a future quantum/approximate one) later without changing what feeds in or out
- FEAT-105. Negotiated settlement-unit fallback — when an owner's customer base trades in a unit this platform doesn't natively support, the business can propose and settle on a mutually agreed unit without a human negotiating it line by line

---
Batch 1: 67 native features. Batch 2: 21 frontier features (FEAT-068–088). Batch 3: 17 deep-horizon features (FEAT-089–105). Zero external accounts required for any of them. More batches to follow, same non-padded approach as the integrations list.
