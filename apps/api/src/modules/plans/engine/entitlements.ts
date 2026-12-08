// ============================================================================
// FILE: /apps/api/src/modules/plans/engine/entitlements.ts
// ============================================================================
// The rules behind paid plans (FEAT-112 core). Pure: no DB, no clock, no
// network. It decides three things from a plan definition: is a feature on,
// can another person join, and does the customer have allowance left for a
// costly action.
//
// IMPORTANT: this file contains NO plan names, NO prices, NO limits and NO
// feature lists. Every one of those is data the owner enters later (see
// docs/PLANS-AND-LIMITS.md). The engine only knows how to apply whatever
// plan definition it is handed, so the owner can change what a plan includes
// any day without a code change.
//
// Policy (every choice has a written reason):
//   - Anything not explicitly granted is OFF. A feature missing from a plan,
//     a metered driver with no quota row, or an unknown plan all mean "no".
//     A forgotten entry should never accidentally give something away.
//   - Unlimited must be chosen on purpose: allowance null means unlimited,
//     and 0 means none. They are never confused with "not set".
//   - seats null means no seat limit; otherwise it is the maximum number of
//     people. One-person plans are seats 1, a three-person plan is seats 3.
//   - At the limit, the owner decides per quota what happens: hard-stop,
//     ask-upgrade, or allow-overage (extra units billed). The engine reports
//     how many units are overage so billing can charge for exactly that.
//   - A warning threshold (warnAtPercent) only warns; it never blocks.
//   - Malformed requests (non-positive or non-finite units) are blocked with
//     a reason, never silently allowed.

export type MeteredDriver =
  | 'llm_tokens'
  | 'gpu_seconds'
  | 'video_minutes'
  | 'voice_minutes'
  | 'messages'
  | 'storage_gb'
  | 'api_calls';

export const METERED_DRIVERS: MeteredDriver[] = [
  'llm_tokens',
  'gpu_seconds',
  'video_minutes',
  'voice_minutes',
  'messages',
  'storage_gb',
  'api_calls',
];

export type LimitBehavior = 'hard-stop' | 'ask-upgrade' | 'allow-overage';

export interface QuotaRule {
  allowance: number | null; // null = unlimited, 0 = none
  onLimit: LimitBehavior;
  warnAtPercent?: number; // 1-100
}

export interface PlanDefinition {
  key: string;
  name: string;
  seats: number | null; // null = no seat limit
  features: string[];
  quotas: Partial<Record<MeteredDriver, QuotaRule>>;
}

export type SeatVerdict = { ok: true } | { ok: false; reason: string };

export interface UsageVerdict {
  allowed: boolean;
  verdict: 'allowed' | 'warn' | 'overage' | 'blocked' | 'ask-upgrade' | 'invalid';
  remaining: number | null; // null = unlimited
  overageUnits: number;
  reason: string;
}

export function isFeatureOn(plan: PlanDefinition | null | undefined, featureKey: string): boolean {
  if (!plan || !Array.isArray(plan.features)) return false;
  return plan.features.includes(featureKey);
}

export function canAddMember(plan: PlanDefinition | null | undefined, currentMembers: number): SeatVerdict {
  if (!plan) return { ok: false, reason: 'unknown plan' };
  if (!Number.isInteger(currentMembers) || currentMembers < 0) {
    return { ok: false, reason: 'the current member count is not valid' };
  }
  if (plan.seats === null) return { ok: true };
  if (currentMembers + 1 > plan.seats) {
    return {
      ok: false,
      reason: plan.name + ' allows ' + plan.seats + ' ' + (plan.seats === 1 ? 'person' : 'people') + '; adding another would exceed that',
    };
  }
  return { ok: true };
}

export function checkUsage(
  plan: PlanDefinition | null | undefined,
  driver: MeteredDriver,
  usedThisPeriod: number,
  requestedUnits: number,
): UsageVerdict {
  const invalid = (reason: string): UsageVerdict => ({
    allowed: false,
    verdict: 'invalid',
    remaining: 0,
    overageUnits: 0,
    reason,
  });

  if (!plan) return invalid('unknown plan');
  if (!METERED_DRIVERS.includes(driver)) return invalid('unknown cost driver');
  if (!Number.isFinite(usedThisPeriod) || usedThisPeriod < 0) return invalid('usage so far is not a valid number');
  if (!Number.isFinite(requestedUnits) || requestedUnits <= 0) return invalid('requested units must be a positive number');

  const quota = plan.quotas?.[driver];
  if (!quota) {
    return {
      allowed: false,
      verdict: 'blocked',
      remaining: 0,
      overageUnits: 0,
      reason: plan.name + ' has no allowance defined for ' + driver,
    };
  }

  if (quota.allowance === null) {
    return { allowed: true, verdict: 'allowed', remaining: null, overageUnits: 0, reason: 'unlimited on this plan' };
  }

  const projected = usedThisPeriod + requestedUnits;
  const remaining = Math.max(0, quota.allowance - usedThisPeriod);

  if (projected <= quota.allowance) {
    const percent = quota.allowance === 0 ? 100 : (projected / quota.allowance) * 100;
    if (quota.warnAtPercent !== undefined && percent >= quota.warnAtPercent) {
      return {
        allowed: true,
        verdict: 'warn',
        remaining: quota.allowance - projected,
        overageUnits: 0,
        reason: 'this brings usage to ' + Math.round(percent) + '% of the allowance',
      };
    }
    return { allowed: true, verdict: 'allowed', remaining: quota.allowance - projected, overageUnits: 0, reason: 'within allowance' };
  }

  if (quota.onLimit === 'allow-overage') {
    const overageUnits = usedThisPeriod >= quota.allowance ? requestedUnits : projected - quota.allowance;
    return {
      allowed: true,
      verdict: 'overage',
      remaining: 0,
      overageUnits,
      reason: overageUnits + ' unit(s) are beyond the allowance and will be billed as extra',
    };
  }

  return {
    allowed: false,
    verdict: quota.onLimit === 'ask-upgrade' ? 'ask-upgrade' : 'blocked',
    remaining,
    overageUnits: 0,
    reason:
      quota.onLimit === 'ask-upgrade'
        ? 'the allowance is used up; upgrading the plan raises it'
        : 'the allowance is used up until the next period',
  };
}

// Sanity-checks a plan table the owner has edited, so a typo is caught
// before it reaches a customer. Returns a list of plain-language problems;
// an empty list means the catalog is sound.
export function validatePlanCatalog(plans: PlanDefinition[]): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const plan of plans || []) {
    if (!plan.key || !plan.key.trim()) problems.push('a plan has no key');
    if (seen.has(plan.key)) problems.push('duplicate plan key: ' + plan.key);
    seen.add(plan.key);
    if (plan.seats !== null && (!Number.isInteger(plan.seats) || plan.seats < 1)) {
      problems.push(plan.key + ': seats must be a whole number of at least 1, or null for no limit');
    }
    if (new Set(plan.features).size !== plan.features.length) {
      problems.push(plan.key + ': a feature is listed twice');
    }
    for (const [driver, quota] of Object.entries(plan.quotas || {})) {
      if (!METERED_DRIVERS.includes(driver as MeteredDriver)) {
        problems.push(plan.key + ': unknown cost driver ' + driver);
        continue;
      }
      if (!quota) continue;
      if (quota.allowance !== null && (!Number.isFinite(quota.allowance) || quota.allowance < 0)) {
        problems.push(plan.key + ': ' + driver + ' allowance must be zero or more, or null for unlimited');
      }
      if (quota.warnAtPercent !== undefined && (!(quota.warnAtPercent >= 1) || !(quota.warnAtPercent <= 100))) {
        problems.push(plan.key + ': ' + driver + ' warnAtPercent must be between 1 and 100');
      }
    }
  }
  return problems;
}
