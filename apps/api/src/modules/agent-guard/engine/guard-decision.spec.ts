import {
  DEFAULT_POLICY,
  GuardPolicy,
  PENDING_LIFETIME_MS,
  decideAction,
  expiryFrom,
  isExpired,
  periodStart,
} from './guard-decision';

const auto: GuardPolicy = { autonomy: 'auto', trustedForMessages: true, spendCapPerPeriod: 100 };

describe('decideAction - defaults and autonomy', () => {
  it('with no policy, defaults to suggest-only and queues even a harmless action', () => {
    const r = decideAction(null, { kind: 'other' }, 0);
    expect(r.verdict).toBe('queue');
    expect(r.reasons).toContain('this agent category is set to suggest-only');
  });

  it('the default policy is suggest-only, untrusted, with no cap', () => {
    expect(DEFAULT_POLICY).toEqual({ autonomy: 'suggest', trustedForMessages: false, spendCapPerPeriod: null });
  });

  it('auto executes a harmless action silently', () => {
    expect(decideAction(auto, { kind: 'other' }, 0).verdict).toBe('execute');
  });

  it('notify executes but says the owner will be told', () => {
    const r = decideAction({ ...auto, autonomy: 'notify' }, { kind: 'other' }, 0);
    expect(r.verdict).toBe('execute-and-notify');
  });

  it('suggest queues everything, even when trusted and capped', () => {
    const r = decideAction({ ...auto, autonomy: 'suggest' }, { kind: 'other' }, 0);
    expect(r.verdict).toBe('queue');
  });
});

describe('decideAction - irreversible actions', () => {
  it('always queue, even for a fully autonomous trusted category', () => {
    const r = decideAction(auto, { kind: 'irreversible' }, 0);
    expect(r.verdict).toBe('queue');
    expect(r.reasons).toContain('irreversible actions always need your approval');
  });
});

describe('decideAction - customer-facing messages', () => {
  it('queues a message when the category is not trusted for messages', () => {
    const r = decideAction({ ...auto, trustedForMessages: false }, { kind: 'message' }, 0);
    expect(r.verdict).toBe('queue');
    expect(r.reasons[0]).toContain('until this category is marked trusted');
  });

  it('sends a message on its own once the category is trusted and autonomous', () => {
    expect(decideAction(auto, { kind: 'message' }, 0).verdict).toBe('execute');
  });
});

describe('decideAction - spending', () => {
  it('queues any spend when the owner has set no cap, however autonomous the category', () => {
    const r = decideAction({ ...auto, spendCapPerPeriod: null }, { kind: 'spend', amount: 1 }, 0);
    expect(r.verdict).toBe('queue');
    expect(r.reasons[0]).toContain('no spend cap');
  });

  it('executes a spend that stays under the cap', () => {
    expect(decideAction(auto, { kind: 'spend', amount: 40 }, 50).verdict).toBe('execute');
  });

  it('allows spending exactly up to the cap', () => {
    expect(decideAction(auto, { kind: 'spend', amount: 50 }, 50).verdict).toBe('execute');
  });

  it('queues a spend that would pass the cap and says by how much', () => {
    const r = decideAction(auto, { kind: 'spend', amount: 50.01 }, 50);
    expect(r.verdict).toBe('queue');
    expect(r.reasons[0]).toBe('this would bring spending to 100.01 against a limit of 100.00');
  });

  it('compares to the cent so floating-point drift cannot tip a spend over the cap', () => {
    // 0.1 + 0.2 is 0.30000000000000004 in floating point; at a 0.30 cap it must still be allowed.
    const r = decideAction({ ...auto, spendCapPerPeriod: 0.3 }, { kind: 'spend', amount: 0.2 }, 0.1);
    expect(r.verdict).toBe('execute');
  });

  it('a cap of zero means no autonomous spending at all', () => {
    const r = decideAction({ ...auto, spendCapPerPeriod: 0 }, { kind: 'spend', amount: 0.01 }, 0);
    expect(r.verdict).toBe('queue');
  });
});

describe('decideAction - reasons are reported together', () => {
  it('lists every reason that applies at once', () => {
    const r = decideAction(
      { autonomy: 'suggest', trustedForMessages: false, spendCapPerPeriod: null },
      { kind: 'irreversible' },
      0,
    );
    expect(r.verdict).toBe('queue');
    expect(r.reasons).toHaveLength(2);
  });
});

describe('decideAction - malformed input is refused, not queued', () => {
  it('refuses an unknown action kind', () => {
    expect(decideAction(auto, { kind: 'teleport' as any }, 0).verdict).toBe('refuse');
  });

  it('refuses a spend with no amount, a zero amount, a negative amount or a non-number', () => {
    for (const amount of [undefined, null, 0, -5, NaN, '10' as any]) {
      expect(decideAction(auto, { kind: 'spend', amount }, 0).verdict).toBe('refuse');
    }
  });

  it('refuses an unknown autonomy level and an invalid cap', () => {
    expect(decideAction({ ...auto, autonomy: 'yolo' as any }, { kind: 'other' }, 0).verdict).toBe('refuse');
    expect(decideAction({ ...auto, spendCapPerPeriod: -1 }, { kind: 'other' }, 0).verdict).toBe('refuse');
    expect(decideAction({ ...auto, spendCapPerPeriod: NaN }, { kind: 'other' }, 0).verdict).toBe('refuse');
  });

  it('refuses when the amount already spent is not a valid number', () => {
    expect(decideAction(auto, { kind: 'other' }, -1).verdict).toBe('refuse');
    expect(decideAction(auto, { kind: 'other' }, NaN).verdict).toBe('refuse');
  });
});

describe('period and expiry helpers', () => {
  it('periodStart is the first of the month in UTC', () => {
    expect(periodStart(new Date('2026-12-17T23:59:00Z')).toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(periodStart(new Date('2027-01-01T00:00:00Z')).toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });

  it('a pending action expires seven days after it was queued', () => {
    const now = new Date('2026-12-07T12:00:00Z');
    expect(expiryFrom(now).getTime() - now.getTime()).toBe(PENDING_LIFETIME_MS);
    expect(PENDING_LIFETIME_MS).toBe(7 * 24 * 3600_000);
  });

  it('isExpired is true at and after the expiry instant, false before', () => {
    const expiry = new Date('2026-12-14T12:00:00Z');
    expect(isExpired(expiry, new Date('2026-12-14T11:59:59Z'))).toBe(false);
    expect(isExpired(expiry, new Date('2026-12-14T12:00:00Z'))).toBe(true);
    expect(isExpired(expiry, new Date('2026-12-15T00:00:00Z'))).toBe(true);
  });
});
