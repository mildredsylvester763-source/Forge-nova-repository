// ============================================================================
// FILE: /apps/api/src/modules/products/engine/graveyard.ts
// ============================================================================
// "Graveyard" pattern library (BizStack Learning/Portfolio Layer #3,
// closes FEAT-007 in the generated features backlog). Pure: no DB, no
// clock. Takes the owner's own history of KILL-verdict ventures and a new
// opportunity's categories, and surfaces exactly which past failures
// share a category — with the real reasons those ventures were killed,
// not a guessed or generic warning.
//
// Policy (every choice has a written reason):
//   - Matching is by shared category only, case-insensitive. Tags would
//     add noise (two products can share a tag for incidental reasons);
//     category is the dimension the kill/scale/pivot decision itself is
//     scoped to, so it's the honest axis to pattern-match on.
//   - A single prior kill in a category is still surfaced — the feature
//     promises to check every opportunity against the FULL history, not
//     just repeated patterns. The count is shown so the owner can judge
//     one data point differently from five.
//   - Reasons are aggregated by exact text and counted, sorted most-common
//     first — the owner sees which specific failure mode recurs, not a
//     deduplicated list that hides how often each one came up.
//   - Warnings are sorted by priorFailureCount, most-killed category
//     first — that's the category most worth hesitating over.
//   - clear === true only when the new opportunity's categories have zero
//     overlap with ANY killed venture's categories — absence of warnings
//     is a real, checked finding, not a default.

export interface KilledVenture {
  productId: string;
  productName: string;
  categories: string[];
  reasons: string[];
  killedAt: string;
}

export interface GraveyardWarning {
  category: string;
  priorFailureCount: number;
  commonReasons: Array<{ reason: string; count: number }>;
  mostRecentKillAt: string;
  exampleProductNames: string[];
}

export interface GraveyardCheckResult {
  warnings: GraveyardWarning[];
  clear: boolean;
}

const MAX_EXAMPLE_NAMES = 3;

export function checkGraveyard(
  newCategories: string[],
  history: KilledVenture[],
): GraveyardCheckResult {
  const normalizedNew = new Set((newCategories || []).map((c) => c.toLowerCase().trim()).filter(Boolean));
  if (normalizedNew.size === 0 || !history || history.length === 0) {
    return { warnings: [], clear: true };
  }

  // category (lowercased) -> ventures killed in it
  const byCategory = new Map<string, KilledVenture[]>();
  for (const venture of history) {
    for (const rawCategory of venture.categories || []) {
      const category = rawCategory.toLowerCase().trim();
      if (!normalizedNew.has(category)) continue;
      const arr = byCategory.get(category) ?? [];
      arr.push(venture);
      byCategory.set(category, arr);
    }
  }

  const warnings: GraveyardWarning[] = [];
  for (const [category, ventures] of byCategory) {
    const reasonCounts = new Map<string, number>();
    let mostRecent = ventures[0].killedAt;
    for (const v of ventures) {
      if (new Date(v.killedAt).getTime() > new Date(mostRecent).getTime()) mostRecent = v.killedAt;
      for (const reason of v.reasons || []) {
        reasonCounts.set(reason, (reasonCounts.get(reason) ?? 0) + 1);
      }
    }
    const commonReasons = [...reasonCounts.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count);

    warnings.push({
      category,
      priorFailureCount: ventures.length,
      commonReasons,
      mostRecentKillAt: mostRecent,
      exampleProductNames: ventures.slice(0, MAX_EXAMPLE_NAMES).map((v) => v.productName),
    });
  }

  warnings.sort((a, b) => b.priorFailureCount - a.priorFailureCount);

  return { warnings, clear: warnings.length === 0 };
}
