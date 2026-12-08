import {
  PlanDefinition,
  canAddMember,
  checkUsage,
  isFeatureOn,
  validatePlanCatalog,
} from './entitlements';

// Test plans only. These are invented fixtures for exercising the engine;
// they are NOT the real plans and carry no real numbers.
const solo: PlanDefinition = {
  key: 'test-solo',
  name: 'Test Solo',
  seats: 1,
  features: ['agent_guard', 'video_ads'],
  quotas: {
    llm_tokens: { allowance: 1000, onLimit: 'hard-stop', warnAtPercent: 80 },
    video_minutes: { allowance: 10, onLimit: 'ask-upgrade' },
    messages: { allowance: 100, onLimit: 'allow-overage' },
    gpu_seconds: { allowance: null, onLimit: 'hard-stop' },
    voice_minutes: { allowance: 0, onLimit: 'ask-upgrade' },
  },
};
const studio: PlanDefinition = { ...solo, key: 'test-studio', name: 'Test Studio', seats: 3 };
const group: PlanDefinition = { ...solo, key: 'test-group', name: 'Test Group', seats: null };

describe('isFeatureOn', () => {
  it('is on only for features the plan lists', () => {
    expect(isFeatureOn(solo, 'agent_guard')).toBe(true);
    expect(isFeatureOn(solo, 'ai_calls')).toBe(false);
  });

  it('is off for an unknown plan or a missing feature list', () => {
    expect(isFeatureOn(null, 'agent_guard')).toBe(false);
    expect(isFeatureOn(undefined, 'agent_guard')).toBe(false);
    expect(isFeatureOn({ ...solo, features: undefined as any }, 'agent_guard')).toBe(false);
  });
});

describe('canAddMember', () => {
  it('a one-person plan cannot add a second person', () => {
    expect(canAddMember(solo, 0).ok).toBe(true);
    const r = canAddMember(solo, 1);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toBe('Test Solo allows 1 person; adding another would exceed that');
  });

  it('a three-person plan allows up to three and no more', () => {
    expect(canAddMember(studio, 2).ok).toBe(true);
    const r = canAddMember(studio, 3);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('3 people');
  });

  it('a plan with null seats has no seat limit', () => {
    expect(canAddMember(group, 5000).ok).toBe(true);
  });

  it('refuses an unknown plan and an invalid member count', () => {
    expect(canAddMember(null, 0).ok).toBe(false);
    expect(canAddMember(solo, -1).ok).toBe(false);
    expect(canAddMember(solo, 1.5).ok).toBe(false);
  });
});

describe('checkUsage - within the allowance', () => {
  it('allows usage under the allowance and reports what remains', () => {
    const r = checkUsage(solo, 'llm_tokens', 100, 200);
    expect(r.allowed).toBe(true);
    expect(r.verdict).toBe('allowed');
    expect(r.remaining).toBe(700);
  });

  it('allows using exactly the last unit', () => {
    const r = checkUsage(solo, 'video_minutes', 9, 1);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBe(0);
  });

  it('warns, without blocking, once usage crosses the warning threshold', () => {
    const r = checkUsage(solo, 'llm_tokens', 700, 100); // 800 of 1000 = 80%
    expect(r.allowed).toBe(true);
    expect(r.verdict).toBe('warn');
    expect(r.reason).toContain('80%');
  });

  it('unlimited (null) always allows', () => {
    const r = checkUsage(solo, 'gpu_seconds', 1e9, 1e9);
    expect(r.allowed).toBe(true);
    expect(r.remaining).toBeNull();
  });
});

describe('checkUsage - at the limit, the owner\'s chosen behavior', () => {
  it('hard-stop blocks', () => {
    const r = checkUsage(solo, 'llm_tokens', 950, 100);
    expect(r.allowed).toBe(false);
    expect(r.verdict).toBe('blocked');
    expect(r.remaining).toBe(50);
  });

  it('ask-upgrade blocks and says an upgrade raises the allowance', () => {
    const r = checkUsage(solo, 'video_minutes', 10, 1);
    expect(r.allowed).toBe(false);
    expect(r.verdict).toBe('ask-upgrade');
    expect(r.reason).toContain('upgrading');
  });

  it('allow-overage lets it through and counts exactly the extra units', () => {
    const partial = checkUsage(solo, 'messages', 95, 10);
    expect(partial.allowed).toBe(true);
    expect(partial.verdict).toBe('overage');
    expect(partial.overageUnits).toBe(5);

    const already = checkUsage(solo, 'messages', 120, 10);
    expect(already.overageUnits).toBe(10);
  });

  it('a zero allowance means none, not unlimited', () => {
    const r = checkUsage(solo, 'voice_minutes', 0, 1);
    expect(r.allowed).toBe(false);
    expect(r.verdict).toBe('ask-upgrade');
  });
});

describe('checkUsage - safe defaults and bad input', () => {
  it('blocks a metered driver the plan has no quota row for', () => {
    const r = checkUsage(solo, 'storage_gb', 0, 1);
    expect(r.allowed).toBe(false);
    expect(r.verdict).toBe('blocked');
    expect(r.reason).toContain('no allowance defined');
  });

  it('marks malformed requests invalid and never allows them', () => {
    for (const units of [0, -1, NaN, Infinity]) {
      expect(checkUsage(solo, 'llm_tokens', 0, units).verdict).toBe('invalid');
    }
    expect(checkUsage(solo, 'llm_tokens', -1, 1).verdict).toBe('invalid');
    expect(checkUsage(solo, 'nonsense' as any, 0, 1).verdict).toBe('invalid');
    expect(checkUsage(null, 'llm_tokens', 0, 1).verdict).toBe('invalid');
  });
});

describe('validatePlanCatalog', () => {
  it('accepts a sound catalog', () => {
    expect(validatePlanCatalog([solo, studio, group])).toEqual([]);
  });

  it('catches duplicate keys, bad seats and duplicate features', () => {
    const problems = validatePlanCatalog([
      solo,
      { ...solo },
      { ...solo, key: 'x', seats: 0 },
      { ...solo, key: 'y', features: ['a', 'a'] },
    ]);
    expect(problems.some((p) => p.includes('duplicate plan key'))).toBe(true);
    expect(problems.some((p) => p.includes('seats must be'))).toBe(true);
    expect(problems.some((p) => p.includes('listed twice'))).toBe(true);
  });

  it('catches an unknown driver, a negative allowance and a bad warning percent', () => {
    const problems = validatePlanCatalog([
      {
        ...solo,
        key: 'z',
        quotas: {
          nonsense: { allowance: 1, onLimit: 'hard-stop' },
          llm_tokens: { allowance: -5, onLimit: 'hard-stop' },
          messages: { allowance: 5, onLimit: 'hard-stop', warnAtPercent: 150 },
        } as any,
      },
    ]);
    expect(problems.some((p) => p.includes('unknown cost driver nonsense'))).toBe(true);
    expect(problems.some((p) => p.includes('allowance must be zero or more'))).toBe(true);
    expect(problems.some((p) => p.includes('warnAtPercent'))).toBe(true);
  });
});
