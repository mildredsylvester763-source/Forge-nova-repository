// ============================================================================
// FILE: /apps/api/src/modules/products/huggingface-client.service.ts
// ============================================================================
// Thin HTTP client to the owner's own Hugging Face Inference Endpoint. Every
// call returns an explicit { ok, ... } result, same discipline as
// GenesisClientService in the builder module — a failure on Hugging Face's
// side or the network NEVER throws, so a caller always has a safe fallback
// path (the templated engine) available without a try/catch of its own.
//
// Config (HUGGINGFACE_ENDPOINT_URL, HUGGINGFACE_API_TOKEN) is optional at
// boot: isConfigured() is checked before every call, so the AI layer is
// purely additive — nothing breaks, and nothing even attempts a network
// call, until both are set.

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type HuggingFaceResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: { code: string; message: string } };

const TIMEOUT_MS = 20_000;

@Injectable()
export class HuggingFaceClientService {
  private readonly endpointUrl?: string;
  private readonly apiToken?: string;

  constructor(config: ConfigService) {
    this.endpointUrl = config.get<string>('builder.huggingface.endpointUrl');
    this.apiToken = config.get<string>('builder.huggingface.apiToken');
  }

  isConfigured(): boolean {
    return Boolean(this.endpointUrl && this.apiToken);
  }

  // Sends a single text prompt. The response shape is whatever the owner's
  // own endpoint returns (a custom Inference Endpoint can return anything);
  // this client hands back the parsed JSON body as-is and leaves
  // interpreting it to the caller (see engine/ai-concept-parser.ts for the
  // one consumer that exists today).
  async generate(prompt: string): Promise<HuggingFaceResult<unknown>> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        error: {
          code: 'NOT_CONFIGURED',
          message: 'HUGGINGFACE_ENDPOINT_URL and HUGGINGFACE_API_TOKEN must both be set.',
        },
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(this.endpointUrl!, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiToken}`,
        },
        body: JSON.stringify({
          inputs: prompt,
          parameters: { max_new_tokens: 768, temperature: 0.4 },
        }),
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = text ? safeJsonParse(text) : null;

      if (!response.ok) {
        const message =
          parsed && typeof parsed === 'object' && parsed !== null && 'error' in parsed
            ? String((parsed as { error: unknown }).error)
            : `Hugging Face returned HTTP ${response.status}`;
        return { ok: false, error: { code: `HTTP_${response.status}`, message } };
      }

      return { ok: true, value: parsed };
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'AbortError';
      return {
        ok: false,
        error: {
          code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
          message: timedOut
            ? 'Hugging Face did not respond in time.'
            : error instanceof Error
              ? error.message
              : 'Unknown network error contacting Hugging Face.',
        },
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

function safeJsonParse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}
