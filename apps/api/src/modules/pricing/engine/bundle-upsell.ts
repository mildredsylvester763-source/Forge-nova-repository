// ============================================================================
// FILE: /apps/api/src/modules/pricing/engine/bundle-upsell.ts
// ============================================================================
// Bundle and upsell generator (BizStack Product & Offer Generation #36).
// Pure: no DB, no clock, no network. The caller supplies the owner's
// product list; the engine finds pairs worth offering together and says
// exactly why, with an honest price and an honest margin check.
//
// Two different offers, deliberately kept apart because they solve
// different problems:
//   - UPSELL: same category, a meaningfully pricier option. Offered at the
//     moment someone is already looking at the cheaper one.
//   - BUNDLE: different categories, both already selling. Offered as "buy
//     these together," priced below the sum to earn the extra sale.
//
// Policy (every choice has a written reason):
//   - Upsell requires the pricier item to be 15%-200% more than the
//     cheaper one: under 15% isn't a meaningful step up, over 200% reads
//     as a bait-and-switch rather than a believable next tier.
//   - Bundle candidates must both have at least one real order: bundling
//     an unproven product onto a proven one risks the proven one's own
//     conversion; two unproven products together is a guess, not an offer.
//   - A bundle discount is only ever offered if the blended margin stays
//     within 5 percentage points of the WORSE of the two items' own
//     margins. When cost data is missing for either item, the discount is
//     capped at a flat 10% and the margin field is reported as unknown
//     rather than guessed.
//   - With more than 30 eligible products, only the top 30 by order count
//     are paired (orders are the realistic proxy for "worth featuring");
//     pairing every product against every other is O(n^2) and most of
//     those pairs would never be shown to a customer anyway.
//   - Output is capped at 10 suggestions, ranked by expected lift (order
//     count for bundles, price gap for upsells) - a list a human will
//     actually read, not a dump of every mathematically valid pair.

export interface ProductForBundling {
  id: string;
  name: string;
  price: number;
  costPerUnit?: number | null;
  orders: number;
  categories?: string[] | null;
}

export interface BundleSuggestion {
  kind: 'upsell' | 'bundle';
  productIds: [string, string];
  productNames: [string, string];
  suggestedPrice: number;
  individualTotal: number;
  discountPercent: number;
  blendedMarginPercent: number | null;
  rationale: string;
}

export interface BundleUpsellResult {
  suggestions: BundleSuggestion[];
  consideredProducts: number;
  skippedReasons: string[];
}

const MAX_CANDIDATES = 30;
const MAX_SUGGESTIONS = 10;
const UPSELL_MIN_STEP = 0.15;
const UPSELL_MAX_STEP = 2.0;
const BUNDLE_MARGIN_TOLERANCE_PP = 5;
const BUNDLE_DEFAULT_DISCOUNT = 0.1;
const BUNDLE_MAX_DISCOUNT = 0.2;

function num(v: unknown): number {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function marginPercent(price: number, cost: number | null | undefined): number | null {
  if (cost == null || price <= 0) return null;
  return Math.round(((price - cost) / price) * 1000) / 10;
}

function sharesCategory(a: ProductForBundling, b: ProductForBundling): boolean {
  const ca = new Set((a.categories || []).map((c) => c.toLowerCase()));
  const cb = (b.categories || []).map((c) => c.toLowerCase());
  return cb.some((c) => ca.has(c));
}

export function generateBundleAndUpsellSuggestions(
  products: ProductForBundling[],
): BundleUpsellResult {
  const skippedReasons: string[] = [];
  const eligible = (products || []).filter((p) => p && num(p.price) > 0);
  if (eligible.length < products.length) {
    skippedReasons.push(
      (products.length - eligible.length) + ' product(s) excluded - no usable price set.',
    );
  }
  if (eligible.length < 2) {
    return {
      suggestions: [],
      consideredProducts: eligible.length,
      skippedReasons: [...skippedReasons, 'Fewer than 2 priced products - nothing to pair yet.'],
    };
  }

  const candidates = [...eligible]
    .sort((a, b) => num(b.orders) - num(a.orders))
    .slice(0, MAX_CANDIDATES);
  if (eligible.length > MAX_CANDIDATES) {
    skippedReasons.push(
      'Only the top ' + MAX_CANDIDATES + ' products by order count were paired (' +
        (eligible.length - MAX_CANDIDATES) + ' lower-traffic product(s) were not considered).',
    );
  }

  const upsells: BundleSuggestion[] = [];
  const bundles: BundleSuggestion[] = [];

  for (let i = 0; i < candidates.length; i++) {
    for (let j = i + 1; j < candidates.length; j++) {
      const x = candidates[i];
      const y = candidates[j];
      const [lo, hi] = num(x.price) <= num(y.price) ? [x, y] : [y, x];
      const step = (num(hi.price) - num(lo.price)) / num(lo.price);

      if (sharesCategory(lo, hi) && step >= UPSELL_MIN_STEP && step <= UPSELL_MAX_STEP) {
        upsells.push({
          kind: 'upsell',
          productIds: [lo.id, hi.id],
          productNames: [lo.name, hi.name],
          suggestedPrice: num(hi.price),
          individualTotal: num(hi.price),
          discountPercent: 0,
          blendedMarginPercent: marginPercent(num(hi.price), hi.costPerUnit),
          rationale:
            '"' + hi.name + '" is ' + Math.round(step * 100) + '% more than "' + lo.name +
            '" in the same category - offer it as the upgrade at the point of purchase.',
        });
        continue;
      }

      if (!sharesCategory(lo, hi) && num(x.orders) >= 1 && num(y.orders) >= 1) {
        const marginX = marginPercent(num(x.price), x.costPerUnit);
        const marginY = marginPercent(num(y.price), y.costPerUnit);
        const bothKnown = marginX != null && marginY != null;
        const worseMargin = bothKnown ? Math.min(marginX!, marginY!) : null;

        let discount = BUNDLE_DEFAULT_DISCOUNT;
        if (bothKnown) {
          discount = BUNDLE_MAX_DISCOUNT;
          let accepted = false;
          while (discount >= 0.02) {
            const bundlePrice = Math.round((num(x.price) + num(y.price)) * (1 - discount) * 100) / 100;
            const totalCost = num(x.costPerUnit) + num(y.costPerUnit);
            const blendedMargin = bundlePrice > 0 ? ((bundlePrice - totalCost) / bundlePrice) * 100 : 0;
            if (blendedMargin >= worseMargin! - BUNDLE_MARGIN_TOLERANCE_PP) {
              accepted = true;
              break;
            }
            discount -= 0.01;
          }
          if (!accepted) continue;
        }

        const individualTotal = Math.round((num(x.price) + num(y.price)) * 100) / 100;
        const suggestedPrice = Math.round(individualTotal * (1 - discount) * 100) / 100;
        const totalCost = bothKnown ? num(x.costPerUnit) + num(y.costPerUnit) : null;
        const blendedMarginPercent =
          totalCost != null && suggestedPrice > 0
            ? Math.round(((suggestedPrice - totalCost) / suggestedPrice) * 1000) / 10
            : null;

        bundles.push({
          kind: 'bundle',
          productIds: [x.id, y.id],
          productNames: [x.name, y.name],
          suggestedPrice,
          individualTotal,
          discountPercent: Math.round(discount * 1000) / 10,
          blendedMarginPercent,
          rationale:
            '"' + x.name + '" and "' + y.name + '" are both selling in different categories - ' +
            'bundled at ' + Math.round(discount * 100) + '% off the combined price' +
            (blendedMarginPercent != null ? ', keeping blended margin at ' + blendedMarginPercent + '%' : '') +
            '.',
        });
      }
    }
  }

  const rankedBundles = bundles.sort(
    (a, b) =>
      (num((candidates.find((c) => c.id === b.productIds[0])?.orders) ?? 0) +
        num((candidates.find((c) => c.id === b.productIds[1])?.orders) ?? 0)) -
      (num((candidates.find((c) => c.id === a.productIds[0])?.orders) ?? 0) +
        num((candidates.find((c) => c.id === a.productIds[1])?.orders) ?? 0)),
  );
  const rankedUpsells = upsells.sort(
    (a, b) => b.suggestedPrice - b.individualTotal + (b.suggestedPrice - a.suggestedPrice),
  );

  const suggestions = interleave(rankedUpsells, rankedBundles).slice(0, MAX_SUGGESTIONS);

  return { suggestions, consideredProducts: candidates.length, skippedReasons };
}

function interleave<T>(a: T[], b: T[]): T[] {
  const out: T[] = [];
  const max = Math.max(a.length, b.length);
  for (let i = 0; i < max; i++) {
    if (a[i]) out.push(a[i]);
    if (b[i]) out.push(b[i]);
  }
  return out;
}
