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

  it('leaves the price band untouched when no profitability score is given', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks' });
    expect(result.concepts[0].suggestedPriceMin).toBe(19);
    expect(result.concepts[0].suggestedPriceMax).toBe(99);
  });

  it('leaves the price band untouched in the 4-6 middle band', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 5 });
    expect(result.concepts[0].suggestedPriceMin).toBe(19);
  });

  it('applies exactly +30% at a profitability score of 7 with demand below 7', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 7,
      demandScore: 5,
    });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 1.3));
    expect(result.concepts[0].suggestedPriceMax).toBe(Math.round(99 * 1.3));
  });

  it('climbs to +100% at a perfect profitability score of 10 with demand below 7', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 10,
      demandScore: 0,
    });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 2.0));
  });

  it('compounds with demand to reach +200% when both profitability and demand are maxed', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 10,
      demandScore: 10,
    });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 3.0));
    expect(result.concepts[0].suggestedPriceMax).toBe(Math.round(99 * 3.0));
  });

  it('demand below 7 never triggers the compounding, no matter how high', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 8,
      demandScore: 6.99,
    });
    // Profitability-only lift: t=(8-7)/3 -> pct=0.3+0.3333*0.7=0.5333...
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * (1 + (0.3 + (1 / 3) * 0.7))));
  });

  it('applies exactly -10% at a profitability score of 3', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 3 });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 0.9));
  });

  it('floors at -20% at a profitability score of 0, never lower', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 0 });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 0.8));
  });

  it('interpolates linearly between the -20% floor and the -10% midpoint', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 1.5 });
    // t = 1.5/3 = 0.5 -> pct = -0.2 + 0.5*0.1 = -0.15
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 0.85));
  });

  it('clamps an out-of-range score to 10 rather than letting it skew the output further', () => {
    const result = generateProductConcepts({
      title: 'X',
      category: 'ebooks',
      profitabilityScore: 999,
      demandScore: 999,
    });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 3.0));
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
