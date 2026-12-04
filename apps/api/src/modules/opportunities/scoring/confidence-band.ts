// ============================================================================
// FILE: /apps/api/src/modules/opportunities/scoring/confidence-band.ts
// ============================================================================
// Confidence-interval scoring (BizStack Intelligence Layer #9, closes the
// "every opportunity score ships with a stated confidence band, not a bare
// number" gap in the generated features backlog). Pure: takes the
// ScoreResult the scoring engine already produced and turns its own
// missingSignals list into an honest confidence band around the composite.
//
// Policy (every choice has a written reason):
//   - Confidence is NOT a separately invented statistic. It's the fraction
//     of the six sub-scores that were actually PROVIDED rather than
//     defaulted (scoring.service.ts already tracks this in
//     missingSignals) - a score built from real signals is more trustworthy
//     than one padded out with neutral defaults, and that's the one thing
//     this engine actually knows for certain.
//   - The band's half-width scales linearly from 5 points at 100%
//     confidence (all six signals real) to 40 points at 0% confidence (all
//     six defaulted) - a composite built entirely from defaults is barely
//     more than a guess and the band says so honestly, while a fully-real
//     score still carries a small band rather than claiming false
//     precision.
//   - band label follows the same thresholds as everywhere else in this
//     codebase that grades a continuous score into three tiers: 80%+ high,
//     40-79% medium, under 40% low.
//   - low/high are clamped to the same [0, 100] range the composite itself
//     is clamped to - a confidence band can never claim a score below 0 or
//     above 100 is plausible.

import { ScoreResult } from './scoring.service';
import { COMPOSITE_MIN, COMPOSITE_MAX } from './scoring.config';

export interface ConfidenceBand {
  confidencePercent: number;
  low: number;
  high: number;
  band: 'high' | 'medium' | 'low';
}

const MAX_HALF_WIDTH = 40;
const MIN_HALF_WIDTH = 5;

export function computeConfidenceBand(result: Pick<ScoreResult, 'composite' | 'factors' | 'missingSignals'>): ConfidenceBand {
  const total = result.factors.length;
  const provided = total - result.missingSignals.length;
  const confidencePercent = total > 0 ? Math.round((provided / total) * 1000) / 10 : 0;

  const halfWidth = MAX_HALF_WIDTH - (confidencePercent / 100) * (MAX_HALF_WIDTH - MIN_HALF_WIDTH);
  const low = Math.max(COMPOSITE_MIN, Math.round((result.composite - halfWidth) * 100) / 100);
  const high = Math.min(COMPOSITE_MAX, Math.round((result.composite + halfWidth) * 100) / 100);

  const band: ConfidenceBand['band'] =
    confidencePercent >= 80 ? 'high' : confidencePercent >= 40 ? 'medium' : 'low';

  return { confidencePercent, low, high, band };
}
