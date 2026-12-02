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

  it('nudges the whole price band up 20% when profitabilityScore is 7 or above', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 8 });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 1.2));
    expect(result.concepts[0].suggestedPriceMax).toBe(Math.round(99 * 1.2));
  });

  it('nudges the whole price band down 20% when profitabilityScore is 3 or below', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 2 });
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 0.8));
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

  it('clamps an out-of-range score instead of letting it skew the output unpredictably', () => {
    const result = generateProductConcepts({ title: 'X', category: 'ebooks', profitabilityScore: 999 });
    // Clamped to 10, which is still >= 7, so the +20% band still applies once, not compounded.
    expect(result.concepts[0].suggestedPriceMin).toBe(Math.round(19 * 1.2));
  });
});
