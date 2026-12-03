// ============================================================================
// FILE: /apps/api/src/modules/products/engine/concept-generator.ts
// ============================================================================
// AI product concept generator (BizStack Product & Offer Generation #19).
// Pure: no DB, no clock, no network, no external AI call. Templated rather
// than LLM-driven FOR NOW — this is deliberately a v1 baseline, not a
// permanent design: the owner plans to have his own AI generate and evolve
// these templates and this curve over time. That's exactly why both the
// template table AND the signal-boost table below are kept as plain,
// swappable data rather than logic spread through this file — an
// AI-generation layer can replace or extend either one later without
// anything downstream (the service, the controller, the DTO shape) needing
// to change. Until that layer exists, a deterministic engine is testable
// with pinned vectors and never invents a fact the Opportunity record
// didn't already contain.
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
//   - Price adjustment (owner-specified business rule, not a guess) runs
//     in two layers:
//       1. A BASE curve driven by profitabilityScore alone, continuously
//          rising across the whole 0-10 range (anchors the owner gave
//          explicitly): 0 -> -30% (hard floor), 3 -> -10%, 6 -> +10%,
//          7 -> +50%, then climbing exponentially to 10 -> +300% from
//          profitability alone. Nothing below 3 or above 10 is possible
//          by construction, but nothing caps the curve BETWEEN those
//          other than the shape of the curve itself.
//       2. A SIGNAL BOOST layer on top, multiplicative (not additive),
//          from the other four 0-10 scores the opportunity scanner
//          already produces: demand, competition (this field already
//          measures competitive favorability — the scoring engine treats
//          a higher value as better, same direction as every other
//          sub-score, so no inversion is applied here), trend, and
//          seasonality. Each one only ever helps (floors at 1x, never
//          drags price down) and only kicks in above the neutral midpoint
//          of 5, scaling to 2x at a perfect 10. These compound with each
//          other AND with the base curve, so a rare opportunity where
//          every signal is maxed can clear +2000% even though no single
//          signal's own contribution looks that dramatic — that
//          compounding, not any one number, is where the extreme end
//          comes from. There's no "consumer satisfaction" signal here:
//          an Opportunity hasn't launched yet, so no such data exists for
//          it; that becomes real once a product goes live and the
//          customer-health module has something to report, not before.
//   - The value proposition sentence only ever restates what the brief
//     actually supplied (title, a tag if present) — it never fabricates a
//     target audience or a claim the Opportunity record didn't make.

export interface OpportunityBrief {
  title: string;
  category: string;
  tags?: string[] | null;
  demandScore?: number | null; // 0-10
  competitionScore?: number | null; // 0-10, higher = more favorable/rarer
  profitabilityScore?: number | null; // 0-10
  feasibilityScore?: number | null; // 0-10
  trendScore?: number | null; // 0-10
  seasonalityScore?: number | null; // 0-10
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

// Linear interpolation between two (x, y) control points.
function lerp(x: number, x0: number, y0: number, x1: number, y1: number): number {
  if (x1 === x0) return y0;
  const t = (x - x0) / (x1 - x0);
  return y0 + t * (y1 - y0);
}

// The base curve, driven by profitabilityScore alone, continuous across
// the whole 0-10 range. Control points are the owner's own numbers:
// 0 -> 0.70 (-30%, floor), 3 -> 0.90 (-10%), 6 -> 1.10 (+10%),
// 7 -> 1.50 (+50%), 10 -> 4.00 (+300%). 7-10 grows exponentially rather
// than linearly, per "it has unlimited potential to go high" — the curve
// accelerates rather than flattening out.
function profitabilityCurve(score: number): number {
  if (score <= 3) return lerp(score, 0, 0.7, 3, 0.9);
  if (score <= 6) return lerp(score, 3, 0.9, 6, 1.1);
  if (score <= 7) return lerp(score, 6, 1.1, 7, 1.5);
  const t = (score - 7) / 3;
  return 1.5 * Math.pow(4.0 / 1.5, t);
}

// A secondary signal only ever helps, never hurts: 1x (no effect) at and
// below the neutral midpoint of 5, scaling up to 2x at a perfect 10. Four
// of these compound multiplicatively with each other and with the base
// curve — that compounding, not any single number, is what lets the
// extreme case clear +2000%.
function signalBoost(score: number | null): number {
  if (score == null || score <= 5) return 1;
  const t = (score - 5) / 5;
  return Math.pow(2.0, t);
}

function priceMultiplier(brief: {
  profitabilityScore: number | null;
  demandScore: number | null;
  competitionScore: number | null;
  trendScore: number | null;
  seasonalityScore: number | null;
}): number {
  if (brief.profitabilityScore == null) return 1;
  const base = profitabilityCurve(brief.profitabilityScore);
  const boost =
    signalBoost(brief.demandScore) *
    signalBoost(brief.competitionScore) *
    signalBoost(brief.trendScore) *
    signalBoost(brief.seasonalityScore);
  return base * boost;
}

export function generateProductConcepts(brief: OpportunityBrief): ConceptGenerationResult {
  const family = resolveFamily(brief.category);
  const profitabilityScore = clampScore(brief.profitabilityScore);
  const feasibilityScore = clampScore(brief.feasibilityScore);
  const demandScore = clampScore(brief.demandScore);
  const competitionScore = clampScore(brief.competitionScore);
  const trendScore = clampScore(brief.trendScore);
  const seasonalityScore = clampScore(brief.seasonalityScore);
  const multiplier = priceMultiplier({
    profitabilityScore,
    demandScore,
    competitionScore,
    trendScore,
    seasonalityScore,
  });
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
