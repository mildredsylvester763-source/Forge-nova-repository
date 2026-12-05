import { checkGraveyard, KilledVenture } from './graveyard';

function venture(overrides: Partial<KilledVenture> & { productId: string; productName: string }): KilledVenture {
  return { categories: [], reasons: [], killedAt: '2026-01-01T00:00:00.000Z', ...overrides };
}

describe('checkGraveyard (pinned vectors)', () => {
  it('is clear with no warnings when history is empty', () => {
    const result = checkGraveyard(['food_and_beverage'], []);
    expect(result.clear).toBe(true);
    expect(result.warnings).toEqual([]);
  });

  it('is clear when no killed venture shares a category with the new opportunity', () => {
    const history = [venture({ productId: 'p1', productName: 'A', categories: ['ebooks'] })];
    const result = checkGraveyard(['food_and_beverage'], history);
    expect(result.clear).toBe(true);
  });

  it('surfaces a single prior kill in a matching category', () => {
    const history = [
      venture({ productId: 'p1', productName: 'Soap Co', categories: ['beauty_personal_care'], reasons: ['Margin too thin after shipping costs'] }),
    ];
    const result = checkGraveyard(['beauty_personal_care'], history);
    expect(result.clear).toBe(false);
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0].priorFailureCount).toBe(1);
    expect(result.warnings[0].commonReasons).toEqual([{ reason: 'Margin too thin after shipping costs', count: 1 }]);
  });

  it('is case-insensitive when matching categories', () => {
    const history = [venture({ productId: 'p1', productName: 'X', categories: ['Ebooks'] })];
    const result = checkGraveyard(['ebooks'], history);
    expect(result.clear).toBe(false);
  });

  it('counts and ranks recurring reasons, most common first', () => {
    const history = [
      venture({ productId: 'p1', productName: 'A', categories: ['ebooks'], reasons: ['No repeat demand', 'Priced too low'] }),
      venture({ productId: 'p2', productName: 'B', categories: ['ebooks'], reasons: ['No repeat demand'] }),
      venture({ productId: 'p3', productName: 'C', categories: ['ebooks'], reasons: ['No repeat demand', 'Low feasibility'] }),
    ];
    const result = checkGraveyard(['ebooks'], history);
    expect(result.warnings[0].priorFailureCount).toBe(3);
    expect(result.warnings[0].commonReasons[0]).toEqual({ reason: 'No repeat demand', count: 3 });
  });

  it('tracks the most recent kill date across multiple matches', () => {
    const history = [
      venture({ productId: 'p1', productName: 'A', categories: ['ebooks'], killedAt: '2025-06-01T00:00:00.000Z' }),
      venture({ productId: 'p2', productName: 'B', categories: ['ebooks'], killedAt: '2026-03-01T00:00:00.000Z' }),
    ];
    const result = checkGraveyard(['ebooks'], history);
    expect(result.warnings[0].mostRecentKillAt).toBe('2026-03-01T00:00:00.000Z');
  });

  it('caps example product names at 3 even with more matches', () => {
    const history = Array.from({ length: 5 }, (_, i) =>
      venture({ productId: 'p' + i, productName: 'Product ' + i, categories: ['ebooks'] }),
    );
    const result = checkGraveyard(['ebooks'], history);
    expect(result.warnings[0].priorFailureCount).toBe(5);
    expect(result.warnings[0].exampleProductNames).toHaveLength(3);
  });

  it('sorts multiple matching categories by prior failure count, most-killed first', () => {
    const history = [
      venture({ productId: 'p1', productName: 'A', categories: ['ebooks'] }),
      venture({ productId: 'p2', productName: 'B', categories: ['food_and_beverage'] }),
      venture({ productId: 'p3', productName: 'C', categories: ['food_and_beverage'] }),
      venture({ productId: 'p4', productName: 'D', categories: ['food_and_beverage'] }),
    ];
    const result = checkGraveyard(['ebooks', 'food_and_beverage'], history);
    expect(result.warnings.map((w) => w.category)).toEqual(['food_and_beverage', 'ebooks']);
  });

  it('returns clear when the new opportunity supplies no categories at all', () => {
    const history = [venture({ productId: 'p1', productName: 'A', categories: ['ebooks'] })];
    const result = checkGraveyard([], history);
    expect(result.clear).toBe(true);
  });
});
