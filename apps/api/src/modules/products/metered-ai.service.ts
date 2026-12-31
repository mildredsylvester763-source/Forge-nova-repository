// ============================================================================
// FILE: /apps/api/src/modules/products/metered-ai.service.ts
// ============================================================================
// The owner's AI model behind the usage meter: every AI call first asks the
// customer's plan for allowance. No organization, no plan or no allowance
// means no AI call; the caller falls back to the free templates.
//
// Known limits, stated plainly:
//   - Token use is an ESTIMATE (about 4 characters per token for the prompt,
//     plus the reply limit), not the provider's count.
//   - The estimate is recorded before the call, so a call that then fails
//     still counts. Settling to real usage is a follow-up.
//   - A person in several organizations is charged to the one they own.

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { MeteringService } from '../metering/metering.service';
import { Membership } from '../tenancy/entities/membership.entity';
import { HuggingFaceClientService, HuggingFaceResult } from './huggingface-client.service';

const REPLY_TOKEN_LIMIT = 768; // matches the client's max_new_tokens

export function estimateTokens(prompt: string): number {
  return Math.ceil((prompt || '').length / 4) + REPLY_TOKEN_LIMIT;
}

@Injectable()
export class MeteredAiService {
  constructor(
    private readonly ai: HuggingFaceClientService,
    private readonly metering: MeteringService,
    @InjectRepository(Membership) private readonly memberships: Repository<Membership>,
  ) {}

  isConfigured(): boolean {
    return this.ai.isConfigured();
  }

  async generate(userId: string, prompt: string, source: string): Promise<HuggingFaceResult<unknown>> {
    if (!this.ai.isConfigured()) return this.ai.generate(prompt);

    const mine = await this.memberships.find({ where: { userId } });
    const membership = mine.find((m) => m.role === 'owner') ?? mine[0];
    if (!membership) {
      return { ok: false, error: { code: 'PLAN_LIMIT', message: 'create an organization and choose a plan to use AI' } };
    }

    const usage = await this.metering.consume(membership.organizationId, 'llm_tokens', estimateTokens(prompt), {
      source,
    });
    if (!usage.allowed) {
      return { ok: false, error: { code: 'PLAN_LIMIT', message: usage.reason } };
    }
    return this.ai.generate(prompt);
  }
}
