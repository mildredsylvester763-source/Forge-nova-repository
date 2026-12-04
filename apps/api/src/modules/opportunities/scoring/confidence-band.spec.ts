import { computeConfidenceBand } from './confidence-band';
import { computeScore } from './scoring.service';

const ALL_SIX = { demand: 8, competition: 6, profitability: 7, feasibility: 5, trend: 6, seasonality: 4 };

describe('computeConfidenceBand (pinned vectors)', () => {
  it('reports 100% confidence and the tightest band when all six signals are provided', () => {
    const result = computeScore(ALL_SIX);
    const band = computeConfidenceBand(result);
    expect(band.confidencePercent).toBe(100);
    expect(band.band).toBe('high');
    expect(band.high - result.composite).toBeCloseTo(5, 1);
    expect(result.composite - band.low).toBeCloseTo(5, 1);
  });

  it('reports 0% confidence and the widest band when no signal is provided', () => {
    const result = computeScore({});
    const band = computeConfidenceBand(result);
    expect(band.confidencePercent).toBe(0);
    expect(band.band).toBe('low');
    // Default composite sits mid-range, so a 40-point half-width stays inside [0,100].
    expect(band.high - result.composite).toBeCloseTo(40, 1);
  });

  it('scales confidence by the fraction of signals actually provided (3 of 6 = 50%, medium)', () => {
    const result = computeScore({ demand: 8, profitability: 7, trend: 6 });
    const band = computeConfidenceBand(result);
    expect(band.confidencePercent).toBe(50);
    expect(band.band).toBe('medium');
  });

  it('labels 5 of 6 provided (83.3%) as high and 4 of 6 (66.7%) as medium', () => {
    const five = computeScore({ demand: 8, competition: 6, profitability: 7, feasibility: 5, trend: 6 });
    const four = computeScore({ demand: 8, competition: 6, profitability: 7, feasibility: 5 });
    expect(computeConfidenceBand(five).band).toBe('high');
    expect(computeConfidenceBand(four).band).toBe('medium');
  });

  it('labels 2 of 6 (33.3%) as low', () => {
    const result = computeScore({ demand: 8, profitability: 7 });
    expect(computeConfidenceBand(result).band).toBe('low');
  });

  it('widens the band as confidence drops', () => {
    const full = computeConfidenceBand(computeScore(ALL_SIX));
    const partial = computeConfidenceBand(computeScore({ demand: 8, profitability: 7, trend: 6 }));
    const fullWidth = full.high - full.low;
    const partialWidth = partial.high - partial.low;
    expect(partialWidth).toBeGreaterThan(fullWidth);
  });

  it('never lets the band extend below 0 or above 100', () => {
    const lowScore = computeConfidenceBand({
      composite: 3,
      factors: computeScore({}).factors,
      missingSignals: computeScore({}).missingSignals,
    });
    expect(lowScore.low).toBe(0);

    const highScore = computeConfidenceBand({
      composite: 98,
      factors: computeScore({}).factors,
      missingSignals: computeScore({}).missingSignals,
    });
    expect(highScore.high).toBe(100);
  });
});
