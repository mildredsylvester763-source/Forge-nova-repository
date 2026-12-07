// ============================================================================
// FILE: /apps/api/src/modules/agent-guard/engine/guard-decision.ts
// ============================================================================
// The rule that stands between an agent and the real world (FEAT-012
// per-agent autonomy, FEAT-013 hard spend caps, FEAT-017 draft-review
// queue, FEAT-056 dual control for irreversible actions). Pure: no DB, no
// clock. Given the owner's policy for an agent category, the action the
// agent wants to take, and what that category has already spent this
// period, it answers exactly one of: execute, execute and notify, queue for
// the owner's approval, or refuse.
//
// Policy (every choice has a written reason):
//   - The default for a category with no policy is SUGGEST-ONLY: nothing
//     happens on its own until the owner opts a category in. Autonomy is
//     earned, never assumed.
//   - Money never moves on its own without a cap the OWNER set. If no cap
//     exists the spend is queued, whatever the autonomy level says; this
//     engine never invents a limit.
//   - Spending that would push the period total past the cap is queued, not
//     refused: it is the owner's money and their call, so they get to see
//     it and approve an override.
//   - Irreversible actions (closing a business, large refunds, deletions)
//     always queue, even for a fully autonomous category. Being fast is
//     never worth being unable to undo it.
//   - Customer-facing messages queue until the owner has marked the
//     category trusted for messages. One bad automated message can cost a
//     customer; reviewing the first ones costs a few seconds.
//   - Malformed input (unknown action kind, a spend with no positive
//     amount, an invalid policy) is REFUSED outright rather than queued:
//     garbage should never reach the owner's approval inbox.
//   - All the reasons that apply are reported together, not just the first,
//     so the owner sees everything that needs their eyes at once.
//   - Amounts are compared to the cent, so floating-point drift can never
//     tip an action over or under a cap by a rounding error.

export type Autonomy = 'suggest' | 'notify' | 'auto';
export type ActionKind = 'message' | 'spend' | 'irreversible' | 'other';

export interface GuardPolicy {
  autonomy: Autonomy;
  trustedForMessages: boolean;
  spendCapPerPeriod: number | null;
}

export interface GuardAction {
  kind: ActionKind;
  amount?: number | null;
}

export type GuardResult =
  | { verdict: 'execute' | 'execute-and-notify' | 'queue'; reasons: string[] }
  | { verdict: 'refuse'; reasons: string[] };

export const DEFAULT_POLICY: GuardPolicy = {
  autonomy: 'suggest',
  trustedForMessages: false,
  spendCapPerPeriod: null,
};

const AUTONOMY_LEVELS: Autonomy[] = ['suggest', 'notify', 'auto'];
const ACTION_KINDS: ActionKind[] = ['message', 'spend', 'irreversible', 'other'];

function cents(n: number): number {
  return Math.round(n * 100);
}

function money(n: number): string {
  return (cents(n) / 100).toFixed(2);
}

export function decideAction(
  policy: GuardPolicy | null,
  action: GuardAction,
  spentThisPeriod: number,
): GuardResult {
  const p = policy ?? DEFAULT_POLICY;

  if (!AUTONOMY_LEVELS.includes(p.autonomy)) {
    return { verdict: 'refuse', reasons: ['the policy has an unknown autonomy level'] };
  }
  if (p.spendCapPerPeriod != null && (!Number.isFinite(p.spendCapPerPeriod) || p.spendCapPerPeriod < 0)) {
    return { verdict: 'refuse', reasons: ['the policy has an invalid spend cap'] };
  }
  if (!action || !ACTION_KINDS.includes(action.kind)) {
    return { verdict: 'refuse', reasons: ['unknown action kind'] };
  }
  if (!Number.isFinite(spentThisPeriod) || spentThisPeriod < 0) {
    return { verdict: 'refuse', reasons: ['the amount already spent this period is not a valid number'] };
  }

  if (action.kind === 'spend') {
    const amount = action.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      return { verdict: 'refuse', reasons: ['a spend action needs a positive amount'] };
    }
  }

  const reasons: string[] = [];

  if (action.kind === 'irreversible') {
    reasons.push('irreversible actions always need your approval');
  }

  if (p.autonomy === 'suggest') {
    reasons.push('this agent category is set to suggest-only');
  }

  if (action.kind === 'message' && !p.trustedForMessages) {
    reasons.push('customer-facing messages need your approval until this category is marked trusted');
  }

  if (action.kind === 'spend') {
    const amount = action.amount as number;
    if (p.spendCapPerPeriod == null) {
      reasons.push('no spend cap is set for this category, so it cannot spend on its own');
    } else if (cents(spentThisPeriod) + cents(amount) > cents(p.spendCapPerPeriod)) {
      reasons.push(
        'this would bring spending to ' + money(spentThisPeriod + amount) +
          ' against a limit of ' + money(p.spendCapPerPeriod),
      );
    }
  }

  if (reasons.length > 0) return { verdict: 'queue', reasons };
  if (p.autonomy === 'notify') {
    return { verdict: 'execute-and-notify', reasons: ['allowed by policy; you will be told'] };
  }
  return { verdict: 'execute', reasons: ['allowed by policy'] };
}

// Calendar-month period in UTC: spending caps reset on the 1st.
export function periodStart(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
}

export const PENDING_LIFETIME_MS = 7 * 24 * 3600_000;

export function expiryFrom(now: Date): Date {
  return new Date(now.getTime() + PENDING_LIFETIME_MS);
}

export function isExpired(expiresAt: Date, now: Date): boolean {
  return expiresAt.getTime() <= now.getTime();
}
