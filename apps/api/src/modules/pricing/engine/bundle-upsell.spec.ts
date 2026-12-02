import { generateBundleAndUpsellSuggestions, ProductForBundling } from './bundle-upsell';

function product(overrides: Partial<ProductForBundling> & { id: string; name: string }): ProductForBundling {
  return {
    price: 0,
    orders: 0,
    costPerUnit: null,
    categories: [],
    ...overrides,
  };
}

describe('generateBundleAndUpsellSuggestions (pinned vectors)', () => {
  it('returns nothing with fewer than 2 priced products', () => {
    const result = generateBundleAndUpsellSuggestions([
      product({ id: 'a', name: 'A', price: 10 }),
    ]);
    expect(result.suggestions).toEqual([]);
    expect(result.skippedReasons).toContain('Fewer than 2 priced products - nothing to pair yet.');
  });

  it('excludes unpriced products and reports it', () => {
    const result = generateBundleAndUpsellSuggestions([
      product({ id: 'a', name: 'A', price: 10, orders: 1, categories: ['x'] }),
      product({ id: 'b', name: 'B', price: 0 }),
    ]);
    expect(result.skippedReasons.some((r) => r.includes('1 product(s) excluded'))).toBe(true);
  });

  it('suggests an upsell for a same-category pair with a 15-200% price step', () => {
    const result = generateBundleAndUpsellSuggestions([
      product({ id: 'a', name: 'Basic Course', price: 50, categories: ['courses'] }),
      product({ id: 'b', name: 'Pro Course', price: 70, categories: ['courses'] }),
    ]);
    expect(result.suggestions).toHaveLength(1);
    expect(result.suggestions[0].kind).toBe('upsell');
    expect(result.suggestions[0].productIds).toEqual(['a', 'b']);
    expect(result.suggestions[0].suggestedPrice).toBe(70);
  });

  it('does not suggest an upsell when the price step is under 15%', () => {
    const result = generateBundleAndUpsellSuggestions([
      product({ id: 'a', name: 'A', price: 100, categories: ['courses'] }),
      product({ id: 'b', name: 'B', price: 105, categories: ['courses'] }),
    ]);
    expect(result.suggestions).toEqual([]);
  });

  it('does not suggest an upsell when the price step exceeds 200%', () => {
    const result = generateBundleAndUpsellSuggestions([
      product({ id: 'a', name: 'A', price: 10, categories: ['courses'] }),
      product({ id: 'b', name: 'B', price: 40, categories: ['courses'] }),
    ]);
    expect(result.suggestions).toEqual([]);
  });

  it('requires at least one real order on each side for a cross-category bundle', () => {
    const result = generateBundleAndUpsellSuggestions([
      product({ id: 'a', name: 'A', price: 20, orders: 0, categories: ['food'] }),
      product({ id: 'b', name: 'B', price: 30, orders: 5, categories: ['merch'] }),
    ]);
    expect(result.suggestions).toEqual([]);
  });

  it('bundles a proven cross-category pair at the default 10% discount when costs are unknown', () => {
    const result = generateBundleAndUpsellSuggestions([
      product({ id: 'a', name: 'Candle', price: 20, orders: 3, categories: ['home'] }),
      product({ id: 'b', name: 'Mug', price: 10, orders: 4, categories: ['kitchen'] }),
    ]);
    expect(result.suggestions).toHaveLength(1);
    const s = result.suggestions[0];
    expect(s.kind).toBe('bundle');
    expect(s.individualTotal).toBe(30);
    expect(s.discountPercent).toBe(10);
    expect(s.suggestedPrice).toBe(27);
    expect(s.blendedMarginPercent).toBeNull();
  });

  it('finds the richest discount that still keeps blended margin within 5pp of the worse item when costs are known', () => {
    const result = generateBundleAndUpsellSuggestions([
      product({ id: 'a', name: 'HighMargin', price: 100, costPerUnit: 20, orders: 2, categories: ['a'] }), // 80% margin
      product({ id: 'b', name: 'LowMargin', price: 100, costPerUnit: 80, orders: 2, categories: ['b'] }),  // 20% margin
    ]);
    expect(result.suggestions).toHaveLength(1);
    const s = result.suggestions[0];
    expect(s.blendedMarginPercent).not.toBeNull();
    expect(s.blendedMarginPercent!).toBeGreaterThanOrEqual(20 - 5 - 0.5);
  });

  it('skips a bundle entirely when no discount in range keeps the blended margin honest', () => {
    const result = generateBundleAndUpsellSuggestions([
      product({ id: 'a', name: 'ThinA', price: 50, costPerUnit: 49, orders: 2, categories: ['a'] }), // 2% margin
      product({ id: 'b', name: 'ThinB', price: 50, costPerUnit: 49, orders: 2, categories: ['b'] }), // 2% margin
    ]);
    expect(result.suggestions).toEqual([]);
  });

  it('caps pairing at the top 30 products by order count and reports the overflow', () => {
    const products = Array.from({ length: 35 }, (_, i) =>
      product({ id: 'p' + i, name: 'P' + i, price: 10, orders: 35 - i, categories: ['cat' + (i % 5)] }),
    );
    const result = generateBundleAndUpsellSuggestions(products);
    expect(result.consideredProducts).toBe(30);
    expect(result.skippedReasons.some((r) => r.includes('lower-traffic'))).toBe(true);
  });

  it('caps output at 10 suggestions even when many valid pairs exist', () => {
    const products = Array.from({ length: 10 }, (_, i) =>
      product({ id: 'p' + i, name: 'P' + i, price: 50 + i * 20, orders: 5, categories: ['same'] }),
    );
    const result = generateBundleAndUpsellSuggestions(products);
    expect(result.suggestions.length).toBeLessThanOrEqual(10);
  });
});
