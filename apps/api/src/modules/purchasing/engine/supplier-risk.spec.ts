import { assessSupplierRisk } from './supplier-risk';

describe('assessSupplierRisk (pinned vectors)', () => {
  it('skips a SKU with fewer than 2 order lines and reports why', () => {
    const result = assessSupplierRisk([{ sku: 'SKU-1', supplierId: 's1', qty: 10 }]);
    expect(result.assessments).toEqual([]);
    expect(result.skippedSkus[0]).toContain('SKU-1');
    expect(result.skippedSkus[0]).toContain('only 1 order line');
  });

  it('flags a SKU ordered only ever from one supplier as high risk', () => {
    const result = assessSupplierRisk([
      { sku: 'SKU-1', supplierId: 's1', qty: 10 },
      { sku: 'SKU-1', supplierId: 's1', qty: 20 },
    ]);
    expect(result.assessments).toHaveLength(1);
    expect(result.assessments[0].riskTier).toBe('high');
    expect(result.assessments[0].distinctSupplierCount).toBe(1);
    expect(result.assessments[0].totalQtyOrdered).toBe(30);
  });

  it('flags a SKU with 2 suppliers but 80%+ concentration as medium risk', () => {
    const result = assessSupplierRisk([
      { sku: 'SKU-1', supplierId: 's1', qty: 85 },
      { sku: 'SKU-1', supplierId: 's2', qty: 15 },
    ]);
    expect(result.assessments[0].riskTier).toBe('medium');
    expect(result.assessments[0].topSupplierSharePercent).toBe(85);
  });

  it('rates a genuinely spread SKU as low risk', () => {
    const result = assessSupplierRisk([
      { sku: 'SKU-1', supplierId: 's1', qty: 40 },
      { sku: 'SKU-1', supplierId: 's2', qty: 35 },
      { sku: 'SKU-1', supplierId: 's3', qty: 25 },
    ]);
    expect(result.assessments[0].riskTier).toBe('low');
    expect(result.assessments[0].distinctSupplierCount).toBe(3);
  });

  it('treats exactly 80% as already concentrated (medium), not low', () => {
    const result = assessSupplierRisk([
      { sku: 'SKU-1', supplierId: 's1', qty: 80 },
      { sku: 'SKU-1', supplierId: 's2', qty: 20 },
    ]);
    expect(result.assessments[0].riskTier).toBe('medium');
  });

  it('sorts high risk before medium before low, across multiple SKUs', () => {
    const result = assessSupplierRisk([
      { sku: 'LOW', supplierId: 's1', qty: 34 },
      { sku: 'LOW', supplierId: 's2', qty: 33 },
      { sku: 'LOW', supplierId: 's3', qty: 33 },
      { sku: 'HIGH', supplierId: 's1', qty: 10 },
      { sku: 'HIGH', supplierId: 's1', qty: 10 },
      { sku: 'MEDIUM', supplierId: 's1', qty: 90 },
      { sku: 'MEDIUM', supplierId: 's2', qty: 10 },
    ]);
    expect(result.assessments.map((a) => a.sku)).toEqual(['HIGH', 'MEDIUM', 'LOW']);
  });

  it('ignores a malformed line (missing supplier, zero/negative qty) rather than crashing', () => {
    const result = assessSupplierRisk([
      { sku: 'SKU-1', supplierId: 's1', qty: 10 },
      { sku: 'SKU-1', supplierId: '', qty: 10 } as any,
      { sku: 'SKU-1', supplierId: 's1', qty: 0 },
      { sku: 'SKU-1', supplierId: 's1', qty: -5 },
    ]);
    // Only the first valid line counts, so this SKU still has just 1
    // usable line and gets skipped rather than wrongly assessed.
    expect(result.assessments).toEqual([]);
    expect(result.skippedSkus[0]).toContain('only 1 order line');
  });

  it('handles an empty input with no assessments and no skips', () => {
    const result = assessSupplierRisk([]);
    expect(result.assessments).toEqual([]);
    expect(result.skippedSkus).toEqual([]);
  });
});
