# Generated Features Backlog — Batch 1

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
Batch 1 only — 67 native features, zero external accounts required for any of them. More batches to follow, same non-padded approach as the integrations list.
