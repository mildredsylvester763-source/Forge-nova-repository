import { parseAiConceptResponse } from './ai-concept-parser';

const VALID_CONCEPT = {
  name: 'Starter Kit',
  format: 'Starter kit',
  valueProp: 'Addresses the observed demand directly.',
  suggestedPriceMin: 20,
  suggestedPriceMax: 60,
  effortNote: 'Feasible.',
};

describe('parseAiConceptResponse (pinned vectors)', () => {
  it('accepts a plain JSON array matching the schema', () => {
    const result = parseAiConceptResponse([VALID_CONCEPT, VALID_CONCEPT]);
    expect(result).toHaveLength(2);
  });

  it('extracts and parses JSON from a Hugging Face text-generation array shape', () => {
    const raw = [{ generated_text: 'Sure, here you go:\n' + JSON.stringify([VALID_CONCEPT]) + '\nHope that helps!' }];
    const result = parseAiConceptResponse(raw);
    expect(result).toHaveLength(1);
    expect(result![0].name).toBe('Starter Kit');
  });

  it('extracts JSON wrapped in markdown fences and surrounding prose', () => {
    const raw = '```json\n' + JSON.stringify([VALID_CONCEPT]) + '\n```';
    const result = parseAiConceptResponse(raw);
    expect(result).toHaveLength(1);
  });

  it('drops an individual malformed item rather than failing the whole batch', () => {
    const malformed = { ...VALID_CONCEPT, suggestedPriceMax: 5 }; // max < min after override below
    const brokenItem = { ...malformed, suggestedPriceMin: 50, suggestedPriceMax: 5 };
    const result = parseAiConceptResponse([VALID_CONCEPT, brokenItem]);
    expect(result).toHaveLength(1);
    expect(result![0].name).toBe('Starter Kit');
  });

  it('rejects an item missing a required field', () => {
    const { effortNote, ...missingField } = VALID_CONCEPT;
    const result = parseAiConceptResponse([missingField]);
    expect(result).toBeNull();
  });

  it('rejects a negative suggestedPriceMin', () => {
    const result = parseAiConceptResponse([{ ...VALID_CONCEPT, suggestedPriceMin: -5 }]);
    expect(result).toBeNull();
  });

  it('returns null for unparseable text instead of throwing', () => {
    const result = parseAiConceptResponse('this is not json at all');
    expect(result).toBeNull();
  });

  it('returns null when the parsed value is not an array', () => {
    const result = parseAiConceptResponse({ not: 'an array' });
    expect(result).toBeNull();
  });

  it('returns null for an empty array (nothing valid to use)', () => {
    const result = parseAiConceptResponse([]);
    expect(result).toBeNull();
  });

  it('returns null when every item in the array is invalid', () => {
    const result = parseAiConceptResponse([{ garbage: true }, { also: 'garbage' }]);
    expect(result).toBeNull();
  });
});
