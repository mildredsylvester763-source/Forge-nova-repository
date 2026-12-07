// ============================================================================
// FILE: /apps/api/src/modules/agent-guard/agent-guard.service.ts
// ============================================================================
// Records and enforces the guard's decisions. This service DECIDES and
// RECORDS; it does not itself send the message or move the money. The
// calling module acts only when evaluate() says execute (or
// execute-and-notify), and for queued items acts after the owner approves,
// then calls markExecuted() to close the loop. Keeping the decision in one
// place is the point: every agent asks here first.
//
// Known limit, stated plainly: the spend cap check reads the running total
// and then writes the new row. Calls for the same owner and category are
// serialized inside one running instance (so two simultaneous spends cannot
// both squeeze under the cap), but two SEPARATE instances could still race.
// Closing that fully needs a database-level lock; until then, run one
// instance, or treat the cap as strict per instance.

import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AgentPolicy } from './entities/agent-policy.entity';
import { PendingAgentAction } from './entities/pending-agent-action.entity';
import { CATEGORY_PATTERN, EvaluateActionDto, SetPolicyDto } from './dto/agent-guard.dto';
import {
  DEFAULT_POLICY,
  GuardPolicy,
  decideAction,
  expiryFrom,
  isExpired,
  periodStart,
} from './engine/guard-decision';

export interface EvaluationOutcome {
  id: string;
  verdict: 'execute' | 'execute-and-notify' | 'queue';
  status: string;
  reasons: string[];
}

@Injectable()
export class AgentGuardService {
  private readonly locks = new Map<string, Promise<unknown>>();

  constructor(
    @InjectRepository(AgentPolicy)
    private readonly policies: Repository<AgentPolicy>,
    @InjectRepository(PendingAgentAction)
    private readonly actions: Repository<PendingAgentAction>,
  ) {}

  // ─── Policies ──────────────────────────────────────────────────────────
  async setPolicy(ownerUserId: string, category: string, dto: SetPolicyDto): Promise<AgentPolicy> {
    this.assertCategory(category);
    const existing = await this.policies.findOne({ where: { ownerUserId, category } });
    const row =
      existing ??
      this.policies.create({
        ownerUserId,
        category,
        autonomy: DEFAULT_POLICY.autonomy,
        trustedForMessages: DEFAULT_POLICY.trustedForMessages,
        spendCapPerPeriod: DEFAULT_POLICY.spendCapPerPeriod,
      });
    if (dto.autonomy !== undefined) row.autonomy = dto.autonomy;
    if (dto.trustedForMessages !== undefined) row.trustedForMessages = dto.trustedForMessages;
    if (dto.spendCapPerPeriod !== undefined) row.spendCapPerPeriod = dto.spendCapPerPeriod;
    return this.policies.save(row);
  }

  async listPolicies(ownerUserId: string): Promise<AgentPolicy[]> {
    return this.policies.find({ where: { ownerUserId }, order: { category: 'ASC' } });
  }

  // ─── Asking permission ────────────────────────────────────────────────
  async evaluate(
    ownerUserId: string,
    input: EvaluateActionDto,
    now: Date = new Date(),
  ): Promise<EvaluationOutcome> {
    this.assertCategory(input.category);
    return this.withLock(ownerUserId + ':' + input.category, async () => {
      const policyRow = await this.policies.findOne({ where: { ownerUserId, category: input.category } });
      const policy: GuardPolicy | null = policyRow
        ? {
            autonomy: policyRow.autonomy as GuardPolicy['autonomy'],
            trustedForMessages: policyRow.trustedForMessages,
            spendCapPerPeriod: policyRow.spendCapPerPeriod,
          }
        : null;

      const spent = await this.spentThisPeriod(ownerUserId, input.category, now);
      const result = decideAction(policy, { kind: input.kind, amount: input.amount ?? null }, spent);

      if (result.verdict === 'refuse') {
        throw new BadRequestException(result.reasons.join('; '));
      }

      const queued = result.verdict === 'queue';
      const row = this.actions.create({
        ownerUserId,
        category: input.category,
        kind: input.kind,
        summary: input.summary,
        payload: input.payload ?? null,
        amount: input.kind === 'spend' ? (input.amount ?? null) : null,
        status: queued ? 'pending' : 'executed',
        reasons: result.reasons,
        expiresAt: queued ? expiryFrom(now) : null,
        decidedAt: queued ? null : now,
        createdAt: now,
      });
      const saved = await this.actions.save(row);
      return { id: saved.id, verdict: result.verdict, status: saved.status, reasons: result.reasons };
    });
  }

  // ─── The owner's inbox ───────────────────────────────────────────────
  async listPending(ownerUserId: string, now: Date = new Date()): Promise<PendingAgentAction[]> {
    const rows = await this.actions.find({
      where: { ownerUserId, status: 'pending' },
      order: { createdAt: 'DESC' },
    });
    const live: PendingAgentAction[] = [];
    for (const row of rows) {
      if (row.expiresAt && isExpired(row.expiresAt, now)) {
        row.status = 'expired';
        row.decidedAt = now;
        await this.actions.save(row);
      } else {
        live.push(row);
      }
    }
    return live;
  }

  async approve(ownerUserId: string, id: string, now: Date = new Date()): Promise<PendingAgentAction> {
    return this.decide(ownerUserId, id, 'approved', now);
  }

  async reject(ownerUserId: string, id: string, now: Date = new Date()): Promise<PendingAgentAction> {
    return this.decide(ownerUserId, id, 'rejected', now);
  }

  // The executor calls this after it has actually carried out an approved
  // action, so the record shows the loop closed.
  async markExecuted(ownerUserId: string, id: string): Promise<PendingAgentAction> {
    const row = await this.getOwned(ownerUserId, id);
    if (row.status !== 'approved') {
      throw new ConflictException('only an approved action can be marked executed (this one is ' + row.status + ')');
    }
    row.status = 'executed';
    return this.actions.save(row);
  }

  // ─── Internals ────────────────────────────────────────────────────────
  private async decide(
    ownerUserId: string,
    id: string,
    outcome: 'approved' | 'rejected',
    now: Date,
  ): Promise<PendingAgentAction> {
    const row = await this.getOwned(ownerUserId, id);
    if (row.status !== 'pending') {
      throw new ConflictException('this action is already ' + row.status);
    }
    if (row.expiresAt && isExpired(row.expiresAt, now)) {
      row.status = 'expired';
      row.decidedAt = now;
      await this.actions.save(row);
      throw new ConflictException('this action expired before it was decided; ask the agent again');
    }
    row.status = outcome;
    row.decidedAt = now;
    return this.actions.save(row);
  }

  private async getOwned(ownerUserId: string, id: string): Promise<PendingAgentAction> {
    const row = await this.actions.findOne({ where: { id, ownerUserId } });
    if (!row) throw new NotFoundException('agent action ' + id + ' not found');
    return row;
  }

  // Money already committed this calendar month: autonomous spends that ran,
  // plus spends the owner approved. Counted by when they were decided.
  private async spentThisPeriod(ownerUserId: string, category: string, now: Date): Promise<number> {
    const start = periodStart(now).getTime();
    const rows = await this.actions.find({ where: { ownerUserId, category, kind: 'spend' } });
    let total = 0;
    for (const row of rows) {
      const counts = row.status === 'executed' || row.status === 'approved';
      if (counts && row.decidedAt && row.decidedAt.getTime() >= start) {
        total += Number(row.amount) || 0;
      }
    }
    return total;
  }

  private assertCategory(category: string): void {
    if (typeof category !== 'string' || !CATEGORY_PATTERN.test(category)) {
      throw new BadRequestException(
        'category must be lowercase letters, numbers and hyphens, up to 50 characters',
      );
    }
  }

  private async withLock<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = this.locks.get(key) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const chained = previous.then(() => gate);
    this.locks.set(key, chained);
    await previous;
    try {
      return await fn();
    } finally {
      release();
      if (this.locks.get(key) === chained) this.locks.delete(key);
    }
  }
}
