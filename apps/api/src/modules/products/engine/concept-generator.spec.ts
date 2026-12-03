import { generateProductConcepts, ProductFamily } from './concept-generator';

describe('generateProductConcepts (pinned vectors)', () => {
  it('maps a known category to its family and returns all three format templates', () => {
    const result = generateProductConcepts({ title: 'Reusable Produce Bags', category: 'home_living' });
    expect(result.family).toBe(ProductFamily.PHYSICAL);
    expect(result.concepts).toHaveLength(3);
    expect(result.concepts.map((c) => c.format)).toEqual([
      'Starter kit (single SKU)',
      'Subscription box',
      'Limited seasonal run',
    ]);
  });

  it('falls back to the digital family for an unmapped or "other" category', () => {
    const result = generateProductConcepts({ title: 'Mystery Niche', category: 'other' });
    expect(result.family).toBe(ProductFamily.DIGITAL);
  });

  it('leaves the price band untouched when no profitability score is given, regardless of other scores', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', demandScore: 10, trendScore: 10 });
    expect(result.concepts[0].suggestedPriceMin).toBe(19);
    expect(result.concepts[0].suggestedPriceMax).toBe(99);
  });

  it('applies exactly +10% at a profitability score of 6 with every other signal neutral', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 6 });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 1.1));
  });

  it('applies exactly +50% at a profitability score of 7 with every other signal neutral', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 7 });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 1.5));
  });

  it('applies exactly -10% at a profitability score of 3', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 3 });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 0.9));
  });

  it('floors at -30% at a profitability score of 0, never lower, regardless of other scores', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 0,
      demandScore: 10,
    });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 0.7));
  });

  it('climbs to +300% at a perfect profitability score of 10 with every other signal neutral', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 10 });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 4.0));
  });

  it('a single secondary signal at or below the neutral midpoint of 5 adds no boost', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 7,
      demandScore: 5,
    });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 1.5));
  });

  it('a single secondary signal at 10 doubles the base curve result', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 7,
      demandScore: 10,
    });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 1.5 * 2.0));
  });

  it('four maxed secondary signals compound multiplicatively with the base curve to exceed +2000%', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 10,
      demandScore: 10,
      competitionScore: 10,
      trendScore: 10,
      seasonalityScore: 10,
    });
    // base 4.0 * (2.0)^4 boost = 4.0 * 16 = 64.0 -> +6300%
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 64.0));
    expect(result.concepts[0].suggestedPriceMax).toBe(Math.round(99 * 64.0));
  });

  it('treats competitionScore as already favorable (higher = better), matching the scoring engine, not inverted', () => {
    const highCompetitionScore = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 7,
      competitionScore: 10,
    });
    const lowCompetitionScore = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 7,
      competitionScore: 0,
    });
    expect(highCompetitionScore.concepts[0].suggestedPriceMin).toBeGreaterThan(
      lowCompetitionScore.concepts[0].suggestedPriceMin,
    );
  });

  it('clamps an out-of-range score to 10 rather than letting it skew the output further', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 999,
    });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 4.0));
  });

  it('keeps the default cheapest-first ordering unless BOTH profitability and feasibility are 7+', () => {
    const highProfitOnly = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 9,
      feasibilityScore: 2,
    });
    expect(highProfitOnly.concepts[0].format).toBe('Mini-course (under 2 hours)');
  });

  it('reverses to priciest-first when both profitability and feasibility are 7+', () => {
    const confidentAndBold = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 8,
      feasibilityScore: 7,
    });
    expect(confidentAndBold.concepts[0].format).toBe('1:1 coaching package');
  });

  it('produces an honest, low-confidence effort note when feasibility is unknown', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks' });
    expect(result.concepts[0].effortNote).toContain('weak or unknown');
  });

  it('produces a confident effort note when feasibility is 7+', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', feasibilityScore: 9 });
    expect(result.concepts[0].effortNote).toContain('straightforward');
  });

  it('grounds the value proposition in the brief\'s own title when there is no tag', () => {
    const result = generateProductConcepts({ title: 'Sourdough Starter Kits', category: 'food_and_beverage' });
    expect(result.concepts[0].valueProp).toContain('Sourdough Starter Kits');
  });

  it('grounds the value proposition in the first tag when tags are present, not the title', () => {
    const result = generateProductConcepts({
      title: 'Generic Title',
      category: 'food_and_beverage',
      tags: ['gluten-free baking', 'other-tag'],
    });
    expect(result.concepts[0].valueProp).toContain('gluten-free baking');
    expect(result.concepts[0].valueProp).not.toContain('Generic Title');
  });
});
