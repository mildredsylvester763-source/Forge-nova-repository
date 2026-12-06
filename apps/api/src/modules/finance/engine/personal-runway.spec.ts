import { calculatePersonalRunway } from './personal-runway';

function ok(input: Parameters<typeof calculatePersonalRunway>[0]) {
  const r = calculatePersonalRunway(input);
  if (!r.ok) throw new Error('expected ok, got: ' + r.reason);
  return r.value;
}

describe('calculatePersonalRunway (pinned vectors)', () => {
  it('is self-sustaining with null runway when income covers expenses', () => {
    const r = ok({ savings: 1000, monthlyPersonalExpenses: 2000, monthlyPortfolioNetIncome: 3000 });
    expect(r.base.verdict).toBe('self-sustaining');
    expect(r.base.runwayMonths).toBeNull();
    expect(r.base.monthlyBurn).toBe(0);
  });

  it('treats income exactly equal to expenses as self-sustaining', () => {
    const r = ok({ savings: 0, monthlyPersonalExpenses: 2000, monthlyPortfolioNetIncome: 2000 });
    expect(r.base.verdict).toBe('self-sustaining');
  });

  it('computes runway as savings divided by monthly burn', () => {
    const r = ok({ savings: 12000, monthlyPersonalExpenses: 3000, monthlyPortfolioNetIncome: 1000 });
    expect(r.base.monthlyBurn).toBe(2000);
    expect(r.base.runwayMonths).toBe(6);
    expect(r.base.verdict).toBe('watch');
  });

  it('labels 12 or more months healthy', () => {
    const r = ok({ savings: 24000, monthlyPersonalExpenses: 3000, monthlyPortfolioNetIncome: 1000 });
    expect(r.base.runwayMonths).toBe(12);
    expect(r.base.verdict).toBe('healthy');
  });

  it('labels under 6 months critical', () => {
    const r = ok({ savings: 5000, monthlyPersonalExpenses: 3000, monthlyPortfolioNetIncome: 1000 });
    expect(r.base.runwayMonths).toBe(2.5);
    expect(r.base.verdict).toBe('critical');
  });

  it('reports zero months and critical when there are no savings and a real burn', () => {
    const r = ok({ savings: 0, monthlyPersonalExpenses: 3000, monthlyPortfolioNetIncome: 1000 });
    expect(r.base.runwayMonths).toBe(0);
    expect(r.base.verdict).toBe('critical');
  });

  it('shows a self-sustaining owner what a 25% income drop would do', () => {
    const r = ok({ savings: 6000, monthlyPersonalExpenses: 2000, monthlyPortfolioNetIncome: 2400 });
    expect(r.base.verdict).toBe('self-sustaining');
    // 2400 * 0.75 = 1800 -> burn 200 -> 30 months
    expect(r.incomeDown25Percent.monthlyBurn).toBe(200);
    expect(r.incomeDown25Percent.runwayMonths).toBe(30);
    expect(r.rationale).toContain('25% drop');
  });

  it('says income covers expenses even under stress when the margin is wide enough', () => {
    const r = ok({ savings: 0, monthlyPersonalExpenses: 1000, monthlyPortfolioNetIncome: 5000 });
    expect(r.incomeDown25Percent.verdict).toBe('self-sustaining');
    expect(r.rationale).toContain('even if it dropped 25%');
  });

  it('names negative savings as debt in the rationale', () => {
    const r = ok({ savings: -500, monthlyPersonalExpenses: 3000, monthlyPortfolioNetIncome: 1000 });
    expect(r.base.verdict).toBe('critical');
    expect(r.rationale).toContain('debt');
  });

  it('refuses a non-finite input with a plain reason', () => {
    const r = calculatePersonalRunway({ savings: NaN, monthlyPersonalExpenses: 1, monthlyPortfolioNetIncome: 1 });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.reason).toContain('savings');
  });

  it('refuses negative expenses and negative income', () => {
    const a = calculatePersonalRunway({ savings: 1, monthlyPersonalExpenses: -1, monthlyPortfolioNetIncome: 1 });
    const b = calculatePersonalRunway({ savings: 1, monthlyPersonalExpenses: 1, monthlyPortfolioNetIncome: -1 });
    expect(a.ok).toBe(false);
    expect(b.ok).toBe(false);
  });
});
