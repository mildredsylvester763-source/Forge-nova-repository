// ============================================================================
// FILE: /apps/api/src/modules/purchasing/engine/supplier-risk.ts
// ============================================================================
// Vendor/supplier risk scorer (BizStack #116, closes the "vendor/supplier
// risk scorer" gap flagged in the generated features backlog). Pure: no
// DB, no clock, no network. The caller supplies every recorded purchase-
// order line for the owner (SKU, which supplier it was ordered from, how
// much); this engine finds which SKUs depend on a single supplier with no
// real backup.
//
// Policy (every choice has a written reason):
//   - A SKU needs at least 2 recorded order lines, from any supplier(s),
//     before it's assessed at all. One purchase ever isn't order HISTORY,
//     it's a single data point — calling that "single-sourced" would be a
//     guess dressed up as a finding.
//   - distinctSupplierCount === 1 is always 'high' risk: every recorded
//     order came from one supplier, so there is no fallback on record if
//     that supplier fails.
//   - 2+ suppliers on record but one still supplies 80%+ of total volume
//     is 'medium', not 'low': a backup existing on paper but barely used
//     is a real continuity risk, just a smaller one than true
//     single-sourcing.
//   - Everything else is 'low': genuinely spread across suppliers with no
//     one dominating.
//   - Output is sorted riskiest first (high, then medium, then low; ties
//     broken by how concentrated the top supplier's share is) so the
//     owner sees what needs attention without having to sort it
//     themselves.

export interface SupplyLine {
  sku: string;
  supplierId: string;
  qty: number;
}

export interface SkuRiskAssessment {
  sku: string;
  distinctSupplierCount: number;
  totalQtyOrdered: number;
  topSupplierId: string;
  topSupplierSharePercent: number;
  riskTier: 'high' | 'medium' | 'low';
  rationale: string;
}

export interface SupplierRiskResult {
  assessments: SkuRiskAssessment[];
  skippedSkus: string[];
}

const MIN_LINES_TO_ASSESS = 2;
const CONCENTRATED_SHARE_THRESHOLD = 0.8;
const TIER_RANK: Record<SkuRiskAssessment['riskTier'], number> = { high: 0, medium: 1, low: 2 };

export function assessSupplierRisk(lines: SupplyLine[]): SupplierRiskResult {
  const bySku = new Map<string, SupplyLine[]>();
  for (const line of lines || []) {
    if (!line || !line.sku || !line.supplierId || !(line.qty > 0)) continue;
    const arr = bySku.get(line.sku) ?? [];
    arr.push(line);
    bySku.set(line.sku, arr);
  }

  const assessments: SkuRiskAssessment[] = [];
  const skippedSkus: string[] = [];

  for (const [sku, skuLines] of bySku) {
    if (skuLines.length < MIN_LINES_TO_ASSESS) {
      skippedSkus.push(
        sku + ' - only ' + skuLines.length + ' order line(s) on record, not enough history to assess.',
      );
      continue;
    }

    const bySupplier = new Map<string, number>();
    let totalQty = 0;
    for (const line of skuLines) {
      bySupplier.set(line.supplierId, (bySupplier.get(line.supplierId) ?? 0) + line.qty);
      totalQty += line.qty;
    }

    const ranked = [...bySupplier.entries()].sort((a, b) => b[1] - a[1]);
    const [topSupplierId, topQty] = ranked[0];
    const topSupplierSharePercent = Math.round((topQty / totalQty) * 1000) / 10;
    const distinctSupplierCount = bySupplier.size;

    let riskTier: SkuRiskAssessment['riskTier'];
    let rationale: string;
    if (distinctSupplierCount === 1) {
      riskTier = 'high';
      rationale = 'Every recorded order for this SKU came from a single supplier - no fallback on record if that supplier fails.';
    } else if (topSupplierSharePercent / 100 >= CONCENTRATED_SHARE_THRESHOLD) {
      riskTier = 'medium';
      rationale =
        'Has ' + distinctSupplierCount + ' suppliers on record, but ' + topSupplierSharePercent +
          '% of volume still comes from one - a backup exists but is barely used.';
    } else {
      riskTier = 'low';
      rationale =
        'Spread across ' + distinctSupplierCount + ' suppliers with no single one dominating - a real backup exists.';
    }

    assessments.push({
      sku,
      distinctSupplierCount,
      totalQtyOrdered: totalQty,
      topSupplierId,
      topSupplierSharePercent,
      riskTier,
      rationale,
    });
  }

  assessments.sort(
    (a, b) => TIER_RANK[a.riskTier] - TIER_RANK[b.riskTier] || b.topSupplierSharePercent - a.topSupplierSharePercent,
  );

  return { assessments, skippedSkus };
}
