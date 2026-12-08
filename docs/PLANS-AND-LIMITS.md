# Forge Nova - Plans, Limits and Billing: how it will be structured

Written down now so the build never forgets it. **Claude chooses no prices,
no limits and no plan contents.** Everything below is structure; every number
and every on/off choice is the owner's, entered later into tables.

Plans named by the owner: Free, Plus, Pro, Business, Team, Enterprise.

## The idea in one line

A plan is just a row in a table. The platform asks two questions before it
does anything costly: **"is this feature on for this customer's plan?"** and
**"do they have allowance left?"** Nothing is hard-coded to a plan name, so
the owner can change what a plan includes any day without a code change.

## The pieces

1. **Feature keys.** Every feature in `FEATURE-REGISTRY.md` gets one stable
   key (for example `agent_guard`, `video_ads`, `ai_calls`). The Tier column
   in the registry becomes, in the database, the list of plans each key is on for.
2. **Plan tables (owner-editable):**
   - `plans`: id, name, display order.
   - `plan_features`: plan, feature key, on or off.
   - `plan_quotas`: plan, cost driver, allowance per period, and what happens
     at the limit (see below).
3. **Usage meter (FEAT-111).** Every costly action records who, which
   business, which cost driver and how many units. Metered drivers: LLM
   tokens, GPU seconds, VIDEO minutes, VOICE minutes, MSG sends, STORE
   gigabytes, API calls to metered third parties.
4. **Entitlement check (FEAT-112).** One function every module calls before
   a costly or gated action: is it on, and is there allowance left.
5. **Billing provider (needs the owner's account).** Takes the money, handles
   trials, upgrades, downgrades, proration and invoices. The platform stores
   only which plan a customer is on and what they used.
6. **Usage screen for the customer.** Usage against limit, plus a forecast of
   when they will run out (FEAT-035).
7. **Owner back-office.** Cost to serve per business (FEAT-036), so the owner
   can see profit per plan and tune limits.

## What happens when a limit is reached (OWNER DECIDES, per quota)

The engine will support all of these; the owner picks one per quota:

- Hard stop until the next period.
- Pause and ask the customer to upgrade.
- Allow it and charge per extra unit (pay-as-you-go).
- Warn at a chosen percentage (for example 80%) and then one of the above.

## How plans meet the agent guard

The agent guard's spend cap is the **customer's own safety limit**. The plan
quota is **what the platform allows**. Both apply, and the stricter one wins.

## Team and Enterprise

- Team: several people share one business; needs organizations, members and
  roles (see the tenancy decision below). Whether Team is priced per person
  is the owner's choice.
- Enterprise: per-customer overrides on top of a plan (custom limits), plus
  features that are not metered at all: single sign-on, audit export, uptime
  commitment, data residency, dedicated compute.

## Plan changes

Upgrades take effect immediately. Downgrades take effect at the end of the
period. Existing customers can keep old terms when a price changes
(grandfathering, FEAT-038). Trials are a time-limited plan assignment.

## Prerequisite: tenancy (decide before more tables are added)

Today almost everything is tied to a single user. Plans, Team and
multi-business all need: **organizations**, **businesses** inside them,
**members** with roles, and every table owned by a business instead of a
person. Doing this later means rewriting every table, so it should be
decided before the schema grows further. Recommendation: add it right after
the baseline migration exists, and make it the first thing the usage meter
and entitlements build on.

## Build order

1. Baseline migration (so production has tables at all).
2. Tenancy: organizations, businesses, members, roles.
3. Usage meter.
4. Plan tables and entitlement check.
5. Billing provider connection.
6. Customer usage screen and owner back-office.
7. Route every costly module (video, voice, GPU, messaging) through the
   meter and the entitlement check as it is built.

## Open decisions for the owner

- [ ] Which plan names are final (six listed above).
- [ ] Are limits per business or per account (organization)?
- [ ] Is Team priced per person?
- [ ] What happens at a limit, for each metered driver (options above)?
- [ ] Is there a free trial for paid plans, and how long?
- [ ] Which billing provider the owner will open an account with.
- [ ] Do customers bring their own AI keys for some features (cheaper to run, so possibly a higher limit)?
