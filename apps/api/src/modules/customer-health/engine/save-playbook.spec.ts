import { buildSavePlaybook } from './save-playbook';
import { ChurnRisk } from './churn-engine';

describe('buildSavePlaybook (pinned vectors)', () => {
  it('low band with no factors still gets a monitoring headline and no actions', () => {
    const risk: ChurnRisk = { band: 'low', points: 0, factors: [] };
    expect(buildSavePlaybook(risk)).toEqual({
      band: 'low',
      headline: 'No save action needed yet — keep monitoring on the normal cadence.',
      actions: [],
    });
  });

  it('a single factor produces exactly one action at priority 2', () => {
    const risk: ChurnRisk = {
      band: 'low',
      points: 20,
      factors: ['churn-factor-overdue-invoices'],
    };
    const playbook = buildSavePlaybook(risk);
    expect(playbook.actions).toHaveLength(1);
    expect(playbook.actions[0].factor).toBe('churn-factor-overdue-invoices');
    expect(playbook.actions[0].priority).toBe(2);
  });

  it('medium band orders the detractor signal ahead of the softer spend-decline one', () => {
    const risk: ChurnRisk = {
      band: 'medium',
      points: 40,
      factors: ['churn-factor-declining-spend', 'churn-factor-nps-detractor'],
    };
    const playbook = buildSavePlaybook(risk);
    expect(playbook.actions.map((a) => a.factor)).toEqual([
      'churn-factor-nps-detractor',
      'churn-factor-declining-spend',
    ]);
  });

  it('high band with every factor fired orders by priority then alphabetically within a tier', () => {
    const risk: ChurnRisk = {
      band: 'high',
      points: 100,
      factors: [
        'churn-factor-inactivity',
        'churn-factor-overdue-invoices',
        'churn-factor-overdue-severity',
        'churn-factor-nps-detractor',
        'churn-factor-declining-spend',
      ],
    };
    const playbook = buildSavePlaybook(risk);
    expect(playbook.headline).toBe(
      'Act now — this customer is at real risk of leaving without direct intervention.',
    );
    expect(playbook.actions.map((a) => a.factor)).toEqual([
      'churn-factor-nps-detractor',
      'churn-factor-overdue-severity',
      'churn-factor-overdue-invoices',
      'churn-factor-declining-spend',
      'churn-factor-inactivity',
    ]);
    expect(playbook.actions.map((a) => a.priority)).toEqual([1, 1, 2, 2, 3]);
  });

  it('an unrecognized factor name is skipped rather than guessed at', () => {
    const risk: ChurnRisk = {
      band: 'medium',
      points: 30,
      // Cast needed only because the real engine's type cannot produce this;
      // this guards the playbook builder's own defensive behavior.
      factors: ['some-future-factor-not-yet-mapped' as any],
    };
    expect(buildSavePlaybook(risk).actions).toEqual([]);
  });
});
