// ============================================================================
// FILE: /apps/api/src/modules/products/engine/ai-concept-parser.ts
// ============================================================================
// Turns whatever the Hugging Face endpoint returned into real
// ProductConcept[], or returns null if it can't be trusted. Pure, and
// defensive on purpose: the model's output is NEVER trusted blindly —
// every field is type- and range-checked individually, and a single
// malformed item is dropped rather than failing the whole batch. null
// means "fall back to the templated engine," never "crash."

import { ProductConcept } from './concept-generator';

// Common Hugging Face text-generation shapes, PLUS the raw case where the
// owner's own custom endpoint already returns the array or a string
// directly — all three are tried before giving up.
function extractText(raw: unknown): string | null {
  if (typeof raw === 'string') return raw;
  if (Array.isArray(raw) && raw.length > 0) {
    const first = raw[0] as Record<string, unknown>;
    if (first && typeof first.generated_text === 'string') return first.generated_text;
  }
  if (raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).generated_text === 'string') {
    return (raw as Record<string, unknown>).generated_text as string;
  }
  return null;
}

// A model will often wrap the JSON in prose or markdown fences despite
// being told not to; this pulls out the first balanced-looking [...] span
// rather than trusting the whole response to be clean JSON.
function extractJsonArraySpan(text: string): string {
  const start = text.indexOf('[');
  const end = text.lastIndexOf(']');
  if (start === -1 || end === -1 || end < start) return text;
  return text.slice(start, end + 1);
}

function isValidConcept(item: unknown): item is ProductConcept {
  if (!item || typeof item !== 'object') return false;
  const o = item as Record<string, unknown>;
  return (
    typeof o.name === 'string' && o.name.trim().length > 0 &&
    typeof o.format === 'string' && o.format.trim().length > 0 &&
    typeof o.valueProp === 'string' && o.valueProp.trim().length > 0 &&
    typeof o.effortNote === 'string' && o.effortNote.trim().length > 0 &&
    typeof o.suggestedPriceMin === 'number' && Number.isFinite(o.suggestedPriceMin) && o.suggestedPriceMin >= 0 &&
    typeof o.suggestedPriceMax === 'number' && Number.isFinite(o.suggestedPriceMax) &&
    o.suggestedPriceMax >= o.suggestedPriceMin
  );
}

export function parseAiConceptResponse(raw: unknown): ProductConcept[] | null {
  let candidate: unknown = raw;

  const text = extractText(raw);
  if (text != null) {
    try {
      candidate = JSON.parse(extractJsonArraySpan(text));
    } catch {
      return null;
    }
  }

  if (!Array.isArray(candidate)) return null;

  const concepts: ProductConcept[] = candidate.filter(isValidConcept).map((o) => ({
    name: o.name,
    format: o.format,
    valueProp: o.valueProp,
    effortNote: o.effortNote,
    suggestedPriceMin: o.suggestedPriceMin,
    suggestedPriceMax: o.suggestedPriceMax,
  }));

  return concepts.length > 0 ? concepts : null;
}
