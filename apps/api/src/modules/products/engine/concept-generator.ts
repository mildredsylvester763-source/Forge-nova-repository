// ============================================================================
// FILE: /apps/api/src/modules/products/engine/concept-generator.ts
// ============================================================================
// AI product concept generator (BizStack Product & Offer Generation #19).
// Pure: no DB, no clock, no network, no external AI call. Templated rather
// than LLM-driven FOR NOW — this is deliberately a v1 baseline, not a
// permanent design: the owner plans to have his own AI generate and evolve
// these templates over time. That's exactly why the template table below
// is kept as plain, swappable data rather than logic spread through this
// file — an AI-generation layer can replace or extend FAMILY_FORMATS later
// without anything downstream (the service, the controller, the DTO shape)
// needing to change. Until that layer exists, a deterministic engine is
// testable with pinned vectors and never invents a fact the Opportunity
// record didn't already contain.
//
// Policy (every choice has a written reason):
//   - Format families are picked by product category, not invented per
//     call — the owner can learn "digital_products always offers these 3
//     formats" and build intuition for the tool over time.
//   - An unmapped or OTHER category falls back to the "digital" family:
//     digital goods carry the lowest launch cost of any family, so it's
//     the safest default when the category itself gives no signal.
//   - Default ordering is cheapest-first (safest first). It flips to
//     priciest-first ONLY when both profitabilityScore and
//     feasibilityScore are 7+ (out of 10) — real confidence earns a bolder
//     default, a single weak score does not.
//   - Price adjustment (owner-specified, not a guess):
//       * Profitability 7+: starts at +30%, climbing continuously to +100%
//         at a perfect score of 10 — profitability alone has no fixed
//         ceiling at +30%, it keeps scaling with the score.
//       * When demandScore is ALSO 7+, it compounds on top rather than
//         averaging in, uncapped by anything coded here: at max
//         profitability and max demand together this reaches +200%. The
//         only reason it stops there is that scores top out at 10, not
//         because a ceiling was written into the formula.
//       * Profitability 3 or below: -10% at a score of 3, sliding down to
//         a floor of -20% at a score of 0 — the floor is a hard stop, the
//         increase side has none.
//       * Profitability 4-6, or no score at all: left untouched.
//   - The value proposition sentence only ever restates what the brief
//     actually supplied (title, a tag if present) — it never fabricates a
//     target audience or a claim the Opportunity record didn't make.

export interface OpportunityBrief {
  title: string;
  category: string;
  tags?: string[] | null;
  demandScore?: number | null; // 0-10
  profitabilityScore?: number | null; // 0-10
  feasibilityScore?: number | null; // 0-10
}

export interface ProductConcept {
  name: string;
  format: string;
  valueProp: string;
  suggestedPriceMin: number;
  suggestedPriceMax: number;
  effortNote: string;
}

export interface ConceptGenerationResult {
  family: ProductFamily;
  concepts: ProductConcept[];
}

export enum ProductFamily {
  DIGITAL = 'digital',
  PHYSICAL = 'physical',
  SERVICE = 'service',
  MEDIA = 'media',
  DATA = 'data',
  EDUCATION = 'education',
}

interface FormatTemplate {
  format: string;
  priceMin: number;
  priceMax: number;
}

const FAMILY_FORMATS: Record<ProductFamily, FormatTemplate[]> = {
  [ProductFamily.DIGITAL]: [
    { format: 'Template pack', priceMin: 9, priceMax: 49 },
    { format: 'Toolkit / software utility', priceMin: 19, priceMax: 149 },
    { format: 'Done-for-you automation', priceMin: 49, priceMax: 299 },
  ],
  [ProductFamily.PHYSICAL]: [
    { format: 'Starter kit (single SKU)', priceMin: 15, priceMax: 60 },
    { format: 'Subscription box', priceMin: 20, priceMax: 80 },
    { format: 'Limited seasonal run', priceMin: 10, priceMax: 50 },
  ],
  [ProductFamily.SERVICE]: [
    { format: 'Single consultation session', priceMin: 49, priceMax: 299 },
    { format: 'Fixed-scope one-off package', priceMin: 99, priceMax: 999 },
    { format: 'Monthly retainer', priceMin: 199, priceMax: 1999 },
  ],
  [ProductFamily.MEDIA]: [
    { format: 'Paid newsletter tier', priceMin: 5, priceMax: 25 },
    { format: 'Membership community', priceMin: 9, priceMax: 49 },
    { format: 'Sponsored content slot', priceMin: 50, priceMax: 500 },
  ],
  [ProductFamily.DATA]: [
    { format: 'API data feed', priceMin: 9, priceMax: 99 },
    { format: 'Curated dataset', priceMin: 29, priceMax: 499 },
    { format: 'Lead list / export', priceMin: 19, priceMax: 199 },
  ],
  [ProductFamily.EDUCATION]: [
    { format: 'Mini-course (under 2 hours)', priceMin: 19, priceMax: 99 },
    { format: 'Full course with cohort', priceMin: 99, priceMax: 499 },
    { format: '1:1 coaching package', priceMin: 149, priceMax: 999 },
  ],
};

// Every OpportunityCategory value this engine knows how to route. Kept as
// plain strings (not an import of the enum) so this module stays
// independent of the opportunities module's internals.
const CATEGORY_FAMILY: Record<string, ProductFamily> = {
  // Digital
  digital_products: ProductFamily.DIGITAL,
  software_tools: ProductFamily.DIGITAL,
  saas_micro: ProductFamily.DIGITAL,
  ai_wrappers: ProductFamily.DIGITAL,
  mobile_apps: ProductFamily.DIGITAL,
  games: ProductFamily.DIGITAL,
  plugins_extensions: ProductFamily.DIGITAL,
  api_products: ProductFamily.DIGITAL,
  automations: ProductFamily.DIGITAL,
  templates: ProductFamily.DIGITAL,
  // Education
  niche_education: ProductFamily.EDUCATION,
  ebooks: ProductFamily.EDUCATION,
  online_courses: ProductFamily.EDUCATION,
  coaching_mentorship: ProductFamily.EDUCATION,
  workshops: ProductFamily.EDUCATION,
  // Physical
  physical_micro_manufacturing: ProductFamily.PHYSICAL,
  seasonal_physical_goods: ProductFamily.PHYSICAL,
  print_on_demand: ProductFamily.PHYSICAL,
  merchandise: ProductFamily.PHYSICAL,
  three_d_printing: ProductFamily.PHYSICAL,
  handmade_crafts: ProductFamily.PHYSICAL,
  fashion: ProductFamily.PHYSICAL,
  food_and_beverage: ProductFamily.PHYSICAL,
  beauty_personal_care: ProductFamily.PHYSICAL,
  home_living: ProductFamily.PHYSICAL,
  toys_games: ProductFamily.PHYSICAL,
  pet_products: ProductFamily.PHYSICAL,
  fitness_wellness: ProductFamily.PHYSICAL,
  electronics_accessories: ProductFamily.PHYSICAL,
  seasonal_goods: ProductFamily.PHYSICAL,
  // Service
  local_services: ProductFamily.SERVICE,
  consulting: ProductFamily.SERVICE,
  freelance_services: ProductFamily.SERVICE,
  agency_services: ProductFamily.SERVICE,
  digital_marketing: ProductFamily.SERVICE,
  affiliate_marketing: ProductFamily.SERVICE,
  design_services: ProductFamily.SERVICE,
  technical_services: ProductFamily.SERVICE,
  // Media
  content: ProductFamily.MEDIA,
  newsletters: ProductFamily.MEDIA,
  podcasts: ProductFamily.MEDIA,
  video_content: ProductFamily.MEDIA,
  stock_assets: ProductFamily.MEDIA,
  membership_communities: ProductFamily.MEDIA,
  events_retreats: ProductFamily.MEDIA,
  // Data
  data_arbitrage: ProductFamily.DATA,
  data_products: ProductFamily.DATA,
  datasets: ProductFamily.DATA,
  arbitrage: ProductFamily.DATA,
  lead_generation: ProductFamily.DATA,
};

function resolveFamily(category: string): ProductFamily {
  return CATEGORY_FAMILY[category] ?? ProductFamily.DIGITAL;
}

function clampScore(score: number | null | undefined): number | null {
  if (score == null || !Number.isFinite(score)) return null;
  return Math.max(0, Math.min(10, score));
}

function effortNote(feasibilityScore: number | null): string {
  if (feasibilityScore == null) {
    return 'Feasibility signal is weak or unknown — treat this as a cheap experiment, not a confident bet.';
  }
  if (feasibilityScore >= 7) {
    return 'Feasibility signal is strong — build should be straightforward from existing patterns.';
  }
  if (feasibilityScore >= 4) {
    return 'Moderate feasibility — validate the riskiest assumption before committing.';
  }
  return 'Feasibility signal is weak — treat this as a cheap experiment, not a confident bet.';
}

// See the file-header policy block for the exact numbers and why each one
// was chosen. Both scores are already clamped to 0-10 by the caller.
function priceMultiplier(profitabilityScore: number | null, demandScore: number | null): number {
  if (profitabilityScore == null) return 1;

  if (profitabilityScore <= 3) {
    // -20% at score 0, sliding up to -10% at score 3. Hard floor: -20%.
    const t = profitabilityScore / 3;
    const pct = -0.2 + t * 0.1;
    return 1 + pct;
  }

  if (profitabilityScore < 7) {
    return 1;
  }

  // +30% at score 7, climbing to +100% at score 10 from profitability alone.
  const t = (profitabilityScore - 7) / 3;
  let pct = 0.3 + t * 0.7;

  // Strong demand compounds on top, not averaged in — a rare opportunity
  // (both signals maxed) earns a multiplicative lift, up to +200% at the
  // top of both scales. No ceiling is coded in beyond that; it keeps
  // scaling with whatever these two signals report.
  if (demandScore != null && demandScore >= 7) {
    const demandT = (demandScore - 7) / 3;
    pct = pct * (1 + demandT);
  }

  return 1 + pct;
}

export function generateProductConcepts(brief: OpportunityBrief): ConceptGenerationResult {
  const family = resolveFamily(brief.category);
  const demandScore = clampScore(brief.demandScore);
  const profitabilityScore = clampScore(brief.profitabilityScore);
  const feasibilityScore = clampScore(brief.feasibilityScore);
  const multiplier = priceMultiplier(profitabilityScore, demandScore);
  const primaryTag = brief.tags && brief.tags.length > 0 ? brief.tags[0] : null;

  let templates = FAMILY_FORMATS[family];
  const confidentAndBold = (profitabilityScore ?? 0) >= 7 && (feasibilityScore ?? 0) >= 7;
  if (confidentAndBold) {
    templates = [...templates].reverse();
  }

  const concepts: ProductConcept[] = templates.map((template) => {
    const subject = primaryTag || brief.title;
    return {
      name: brief.title + ' — ' + template.format,
      format: template.format,
      valueProp:
        'For the demand already observed around "' + subject + '", a ' +
          template.format.toLowerCase() + ' addresses it directly without inventing a new audience.',
      suggestedPriceMin: Math.round(template.priceMin * multiplier),
      suggestedPriceMax: Math.round(template.priceMax * multiplier),
      effortNote: effortNote(feasibilityScore),
    };
  });

  return { family, concepts };
}
