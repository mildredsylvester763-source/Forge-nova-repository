// ============================================================================
// FILE: /apps/api/src/modules/products/engine/ai-concept-prompt.ts
// ============================================================================
// Builds the prompt sent to the owner's Hugging Face model. Pure string
// construction: every value in the prompt comes straight from the brief
// the templated engine also uses (see concept-generator.ts) — the AI path
// and the template path are grounded in exactly the same data, so the AI
// is never asked to invent an audience or a fact that isn't already in
// the Opportunity record either.

import { OpportunityBrief, ProductFamily } from './concept-generator';

export function buildConceptPrompt(brief: OpportunityBrief, family: ProductFamily): string {
  const scoreLine = (label: string, value: number | null | undefined) =>
    label + '=' + (value == null ? 'unknown' : value);

  const lines = [
    'You are generating product concepts for a micro-business opportunity already detected by an automated scanner.',
    'Opportunity title: ' + brief.title,
    'Category: ' + brief.category + ' (product family: ' + family + ')',
    brief.tags && brief.tags.length > 0 ? 'Tags: ' + brief.tags.join(', ') : null,
    'Scanner scores (0-10 each): ' +
      [
        scoreLine('demand', brief.demandScore),
        scoreLine('competition', brief.competitionScore),
        scoreLine('profitability', brief.profitabilityScore),
        scoreLine('feasibility', brief.feasibilityScore),
        scoreLine('trend', brief.trendScore),
        scoreLine('seasonality', brief.seasonalityScore),
      ].join(', '),
    'Respond with ONLY a JSON array of exactly 3 product concepts. No prose, no markdown fences, no explanation — the array is the entire response.',
    'Each array item must be an object with exactly these keys: ' +
      'name (string), format (string), valueProp (string, grounded only in the title/tags/category above, invent no new audience or claim), ' +
      'suggestedPriceMin (number), suggestedPriceMax (number, >= suggestedPriceMin), effortNote (string).',
  ].filter((line): line is string => line !== null);

  return lines.join('\n');
}
