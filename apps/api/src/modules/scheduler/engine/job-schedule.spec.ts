import {
  BACKOFF_BASE_MS,
  BACKOFF_MAX_MS,
  MAX_INTERVAL_MS,
  MIN_INTERVAL_MS,
  computeBackoffMs,
  leaseExpiry,
  planAfterRun,
  validateIntervalMs,
} from './job-schedule';

const NOW = new Date('2026-12-06T12:00:00.000Z');

describe('computeBackoffMs', () => {
  it('starts at the base delay and doubles each attempt', () => {
    expect(computeBackoffMs(1)).toBe(30_000);
    expect(computeBackoffMs(2)).toBe(60_000);
    expect(computeBackoffMs(3)).toBe(120_000);
    expect(computeBackoffMs(4)).toBe(240_000);
  });

  it('caps at the 30 minute ceiling', () => {
    expect(computeBackoffMs(20)).toBe(BACKOFF_MAX_MS);
    expect(computeBackoffMs(1000)).toBe(BACKOFF_MAX_MS);
  });

  it('treats zero, negative and non-finite attempts as the first attempt', () => {
    expect(computeBackoffMs(0)).toBe(BACKOFF_BASE_MS);
    expect(computeBackoffMs(-5)).toBe(BACKOFF_BASE_MS);
    expect(computeBackoffMs(NaN)).toBe(BACKOFF_BASE_MS);
  });
});

describe('planAfterRun - success', () => {
  it('marks a one-off job done with no next run', () => {
    const plan = planAfterRun({ attempts: 1, maxAttempts: 5, intervalMs: null }, { ok: true }, NOW);
    expect(plan).toEqual({ status: 'done', runAt: null, attempts: 0, lastError: null });
  });

  it('reschedules a recurring job an interval after it FINISHED, resetting attempts and clearing the error', () => {
    const plan = planAfterRun({ attempts: 3, maxAttempts: 5, intervalMs: 900_000 }, { ok: true }, NOW);
    expect(plan.status).toBe('pending');
    expect(plan.runAt?.toISOString()).toBe('2026-12-06T12:15:00.000Z');
    expect(plan.attempts).toBe(0);
    expect(plan.lastError).toBeNull();
  });

  it('treats a zero interval as a one-off, not a recurring job', () => {
    const plan = planAfterRun({ attempts: 1, maxAttempts: 5, intervalMs: 0 }, { ok: true }, NOW);
    expect(plan.status).toBe('done');
  });
});

describe('planAfterRun - failure', () => {
  it('retries with backoff based on the attempt that just failed', () => {
    const first = planAfterRun({ attempts: 1, maxAttempts: 5, intervalMs: null }, { ok: false, error: 'boom' }, NOW);
    expect(first.status).toBe('pending');
    expect(first.runAt?.toISOString()).toBe('2026-12-06T12:00:30.000Z');
    expect(first.attempts).toBe(1);
    expect(first.lastError).toBe('boom');

    const third = planAfterRun({ attempts: 3, maxAttempts: 5, intervalMs: null }, { ok: false, error: 'boom' }, NOW);
    expect(third.runAt?.toISOString()).toBe('2026-12-06T12:02:00.000Z');
  });

  it('dead-letters a one-off job once attempts are exhausted, keeping the last error', () => {
    const plan = planAfterRun({ attempts: 5, maxAttempts: 5, intervalMs: null }, { ok: false, error: 'still broken' }, NOW);
    expect(plan).toEqual({ status: 'failed', runAt: null, attempts: 5, lastError: 'still broken' });
  });

  it('never kills a recurring job: exhausted attempts wait for the next interval and reset', () => {
    const plan = planAfterRun({ attempts: 5, maxAttempts: 5, intervalMs: 600_000 }, { ok: false, error: 'down' }, NOW);
    expect(plan.status).toBe('pending');
    expect(plan.runAt?.toISOString()).toBe('2026-12-06T12:10:00.000Z');
    expect(plan.attempts).toBe(0);
    expect(plan.lastError).toBe('down');
  });

  it('truncates a runaway error message to 2000 characters', () => {
    const plan = planAfterRun({ attempts: 1, maxAttempts: 5, intervalMs: null }, { ok: false, error: 'x'.repeat(5000) }, NOW);
    expect(plan.lastError).toHaveLength(2000);
  });

  it('dead-letters immediately when maxAttempts is 1', () => {
    const plan = planAfterRun({ attempts: 1, maxAttempts: 1, intervalMs: null }, { ok: false, error: 'nope' }, NOW);
    expect(plan.status).toBe('failed');
  });
});

describe('leaseExpiry', () => {
  it('adds the lease duration to now', () => {
    expect(leaseExpiry(NOW, 600_000).toISOString()).toBe('2026-12-06T12:10:00.000Z');
  });
});

describe('validateIntervalMs', () => {
  it('accepts the minimum, a normal value and the maximum', () => {
    expect(validateIntervalMs(MIN_INTERVAL_MS).ok).toBe(true);
    expect(validateIntervalMs(900_000).ok).toBe(true);
    expect(validateIntervalMs(MAX_INTERVAL_MS).ok).toBe(true);
  });

  it('refuses an interval below the minimum, above the maximum, fractional or non-numeric', () => {
    expect(validateIntervalMs(MIN_INTERVAL_MS - 1).ok).toBe(false);
    expect(validateIntervalMs(MAX_INTERVAL_MS + 1).ok).toBe(false);
    expect(validateIntervalMs(20_000.5).ok).toBe(false);
    expect(validateIntervalMs('900000' as unknown as number).ok).toBe(false);
    expect(validateIntervalMs(NaN).ok).toBe(false);
  });
});
