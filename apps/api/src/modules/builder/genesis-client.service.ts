// ============================================================================
// FILE: /apps/api/src/modules/builder/genesis-client.service.ts
// ============================================================================
// The thin HTTP client to GENESIS's keyed "genapi" surface (the sibling
// AI-generation backend, a separate repo and a separate running service).
// Every call returns an explicit { ok, ... } result - never throws on a
// failure that originates on GENESIS's side or on the network, so a caller
// can never accidentally let an unhandled rejection crash a request. The
// only thing that would throw here is a programmer error in this file.
//
// Config (GENESIS_BASE_URL, GENESIS_API_KEY, GENESIS_PROJECT_ID) is
// optional at boot: isConfigured() is checked before every call so a build
// request fails visibly with a clear reason instead of the app crashing or
// silently doing nothing.

import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type GenesisResult<T> =
  | { ok: true; value: T }
  | { ok: false; error: { code: string; message: string } };

export interface GenesisApplication {
  id: string;
  name: string;
}

export interface GenesisJob {
  jobId: string;
  applicationId: string;
  status: string;
  createdAt?: string;
}

export interface GenesisFile {
  id: string;
  path: string;
}

const TIMEOUT_MS = 15_000;

@Injectable()
export class GenesisClientService {
  private readonly baseUrl?: string;
  private readonly apiKey?: string;
  private readonly projectId?: string;

  constructor(config: ConfigService) {
    this.baseUrl = config.get<string>('builder.genesis.baseUrl');
    this.apiKey = config.get<string>('builder.genesis.apiKey');
    this.projectId = config.get<string>('builder.genesis.projectId');
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.apiKey && this.projectId);
  }

  createApplication(name: string): Promise<GenesisResult<GenesisApplication>> {
    return this.request<GenesisApplication>(
      'POST',
      `/genapi/projects/${this.projectId}/applications`,
      { name },
    );
  }

  generateSource(
    applicationId: string,
    prompt: string,
    idempotencyKey: string,
  ): Promise<GenesisResult<GenesisJob>> {
    return this.request<GenesisJob>(
      'POST',
      `/genapi/applications/${applicationId}/generate`,
      { prompt, idempotencyKey },
    );
  }

  getJob(applicationId: string, jobId: string): Promise<GenesisResult<GenesisJob>> {
    return this.request<GenesisJob>(
      'GET',
      `/genapi/applications/${applicationId}/jobs/${jobId}`,
    );
  }

  listFiles(applicationId: string): Promise<GenesisResult<GenesisFile[]>> {
    return this.request<GenesisFile[]>(
      'GET',
      `/genapi/applications/${applicationId}/files`,
    );
  }

  private async request<T>(
    method: string,
    path: string,
    body?: unknown,
  ): Promise<GenesisResult<T>> {
    if (!this.isConfigured()) {
      return {
        ok: false,
        error: {
          code: 'NOT_CONFIGURED',
          message: 'GENESIS_BASE_URL, GENESIS_API_KEY and GENESIS_PROJECT_ID must all be set.',
        },
      };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const response = await fetch(`${this.baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${this.apiKey}`,
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
      const text = await response.text();
      const parsed = text ? safeJsonParse(text) : null;

      if (!response.ok) {
        const message =
          parsed && typeof parsed === 'object' && parsed !== null && 'message' in parsed
            ? String((parsed as { message: unknown }).message)
            : `GENESIS returned HTTP ${response.status}`;
        return { ok: false, error: { code: `HTTP_${response.status}`, message } };
      }

      return { ok: true, value: parsed as T };
    } catch (error) {
      const timedOut = error instanceof Error && error.name === 'AbortError';
      return {
        ok: false,
        error: {
          code: timedOut ? 'TIMEOUT' : 'NETWORK_ERROR',
          message: timedOut
            ? 'GENESIS did not respond in time.'
            : error instanceof Error
              ? error.message
              : 'Unknown network error contacting GENESIS.',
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
