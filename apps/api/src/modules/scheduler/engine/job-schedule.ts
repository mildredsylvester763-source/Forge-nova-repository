// ============================================================================
// FILE: /apps/api/src/modules/scheduler/engine/job-schedule.ts
// ============================================================================
// The scheduling rules for the durable job runner (closes INT-231: before
// this, nothing in the platform could run on a timer). Pure: no DB, no
// clock of its own (callers pass `now`), no randomness.
//
// Policy (every choice has a written reason):
//   - A successful recurring job is rescheduled `intervalMs` after it
//     FINISHED, not after it was due. If the platform was down for a day,
//     measuring from the original due time would fire a flood of
//     back-to-back catch-up runs; measuring from completion gives one run,
//     then a normal cadence. Handlers that need catch-up semantics (e.g.
//     recurring invoices) already own that logic themselves.
//   - A failed run retries with exponential backoff: 30s, 60s, 120s ... up
//     to a 30 minute ceiling. No jitter on purpose - this function must be
//     deterministic so it can be pinned by tests; the runner's polling
//     interval already spreads load.
//   - `attempts` passed in is the count INCLUDING the run that just
//     happened (the runner increments it when it claims the job), so
//     backoff for the first failure is based on attempt 1.
//   - When a one-off job exhausts its attempts it lands in 'failed' and
//     stays there with its last error - a visible dead letter, never a
//     silent drop.
//   - When a RECURRING job exhausts its attempts it does NOT die: it
//     records the error, resets its attempt counter, and waits for its
//     next normal interval. A business OS job that fires every 15 minutes
//     should recover on its own once the underlying problem is fixed.
//   - Error text is truncated to 2000 characters so a runaway stack trace
//     can never bloat a row.

export type JobStatus = 'pending' | 'running' | 'done' | 'failed';

export interface JobSnapshot {
  attempts: number;
  maxAttempts: number;
  intervalMs: number | null;
}

export type RunOutcome = { ok: true } | { ok: false; error: string };

export interface JobPlan {
  status: 'pending' | 'done' | 'failed';
  runAt: Date | null;
  attempts: number;
  lastError: string | null;
}

export type IntervalVerdict = { ok: true } | { ok: false; reason: string };

export const BACKOFF_BASE_MS = 30_000;
export const BACKOFF_MAX_MS = 30 * 60_000;
export const MIN_INTERVAL_MS = 15_000;
export const MAX_INTERVAL_MS = 30 * 24 * 3600_000;
const MAX_ERROR_LENGTH = 2000;

export function computeBackoffMs(attempt: number): number {
  const a = Math.max(1, Math.floor(Number.isFinite(attempt) ? attempt : 1));
  const ms = BACKOFF_BASE_MS * Math.pow(2, a - 1);
  return Math.min(BACKOFF_MAX_MS, ms);
}

export function leaseExpiry(now: Date, leaseMs: number): Date {
  return new Date(now.getTime() + leaseMs);
}

export function validateIntervalMs(intervalMs: number): IntervalVerdict {
  if (typeof intervalMs !== 'number' || !Number.isInteger(intervalMs)) {
    return { ok: false, reason: 'intervalMs must be a whole number of milliseconds.' };
  }
  if (intervalMs < MIN_INTERVAL_MS) {
    return { ok: false, reason: 'intervalMs must be at least ' + MIN_INTERVAL_MS + ' (the runner polls about that often).' };
  }
  if (intervalMs > MAX_INTERVAL_MS) {
    return { ok: false, reason: 'intervalMs cannot exceed 30 days.' };
  }
  return { ok: true };
}

function truncate(text: string): string {
  return text.length > MAX_ERROR_LENGTH ? text.slice(0, MAX_ERROR_LENGTH) : text;
}

export function planAfterRun(job: JobSnapshot, outcome: RunOutcome, now: Date): JobPlan {
  const recurring = job.intervalMs != null && job.intervalMs > 0;

  if (outcome.ok) {
    if (recurring) {
      return {
        status: 'pending',
        runAt: new Date(now.getTime() + (job.intervalMs as number)),
        attempts: 0,
        lastError: null,
      };
    }
    return { status: 'done', runAt: null, attempts: 0, lastError: null };
  }

  const error = truncate(outcome.error);

  if (job.attempts < job.maxAttempts) {
    return {
      status: 'pending',
      runAt: new Date(now.getTime() + computeBackoffMs(job.attempts)),
      attempts: job.attempts,
      lastError: error,
    };
  }

  if (recurring) {
    return {
      status: 'pending',
      runAt: new Date(now.getTime() + (job.intervalMs as number)),
      attempts: 0,
      lastError: error,
    };
  }

  return { status: 'failed', runAt: null, attempts: job.attempts, lastError: error };
}
