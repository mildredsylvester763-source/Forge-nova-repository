import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { fakeRepo } from '../../common/testing/fake-repository';
import { AgentGuardService } from './agent-guard.service';
import { AgentPolicy } from './entities/agent-policy.entity';
import { PendingAgentAction } from './entities/pending-agent-action.entity';
import { PENDING_LIFETIME_MS } from './engine/guard-decision';

const NOW = new Date('2026-12-07T12:00:00.000Z');
const DAY = 24 * 3600_000;

function build() {
  const policies = fakeRepo<AgentPolicy>();
  const actions = fakeRepo<PendingAgentAction>();
  const service = new AgentGuardService(policies.repo, actions.repo);
  return { service, policyRows: policies.rows, actionRows: actions.rows };
}

const spend = (amount: number) => ({ category: 'ads', kind: 'spend' as const, summary: 'buy ads', amount });

describe('AgentGuardService - defaults and policies', () => {
  it('queues an action for a category with no policy, recording why and when it expires', async () => {
    const { service, actionRows } = build();
    const out = await service.evaluate('o1', { category: 'ads', kind: 'other', summary: 'post' }, NOW);
    expect(out.verdict).toBe('queue');
    expect(out.status).toBe('pending');
    expect(actionRows).toHaveLength(1);
    expect(actionRows[0].expiresAt?.getTime()).toBe(NOW.getTime() + PENDING_LIFETIME_MS);
    expect(actionRows[0].decidedAt).toBeNull();
  });

  it('lets an autonomous category act on its own and records it as executed', async () => {
    const { service, actionRows } = build();
    await service.setPolicy('o1', 'ads', { autonomy: 'auto' });
    const out = await service.evaluate('o1', { category: 'ads', kind: 'other', summary: 'post' }, NOW);
    expect(out.verdict).toBe('execute');
    expect(actionRows[0].status).toBe('executed');
    expect(actionRows[0].decidedAt?.getTime()).toBe(NOW.getTime());
    expect(actionRows[0].expiresAt).toBeNull();
  });

  it('updates a policy partially, keeping the other settings, and null removes the cap', async () => {
    const { service } = build();
    await service.setPolicy('o1', 'ads', { autonomy: 'auto', trustedForMessages: true });
    const capped = await service.setPolicy('o1', 'ads', { spendCapPerPeriod: 50 });
    expect(capped.autonomy).toBe('auto');
    expect(capped.trustedForMessages).toBe(true);
    expect(capped.spendCapPerPeriod).toBe(50);
    const cleared = await service.setPolicy('o1', 'ads', { spendCapPerPeriod: null });
    expect(cleared.spendCapPerPeriod).toBeNull();
    expect(cleared.autonomy).toBe('auto');
    expect(await service.listPolicies('o1')).toHaveLength(1);
  });

  it('keeps one owner\'s policy from affecting another owner', async () => {
    const { service } = build();
    await service.setPolicy('o1', 'ads', { autonomy: 'auto' });
    const mine = await service.evaluate('o1', { category: 'ads', kind: 'other', summary: 'x' }, NOW);
    const theirs = await service.evaluate('o2', { category: 'ads', kind: 'other', summary: 'x' }, NOW);
    expect(mine.verdict).toBe('execute');
    expect(theirs.verdict).toBe('queue');
  });
});

describe('AgentGuardService - spend caps', () => {
  it('stops autonomous spending at the cap and queues the overflow', async () => {
    const { service } = build();
    await service.setPolicy('o1', 'ads', { autonomy: 'auto', spendCapPerPeriod: 100 });
    expect((await service.evaluate('o1', spend(60), NOW)).verdict).toBe('execute');
    expect((await service.evaluate('o1', spend(30), NOW)).verdict).toBe('execute');
    const over = await service.evaluate('o1', spend(20), NOW);
    expect(over.verdict).toBe('queue');
    expect(over.reasons[0]).toContain('110.00 against a limit of 100.00');
  });

  it('counts a spend the owner approved toward the period total', async () => {
    const { service } = build();
    await service.setPolicy('o1', 'ads', { autonomy: 'auto', spendCapPerPeriod: 100 });
    await service.evaluate('o1', spend(90), NOW);
    const queued = await service.evaluate('o1', spend(50), NOW);
    expect(queued.verdict).toBe('queue');
    await service.approve('o1', queued.id, NOW);
    // 90 + 50 approved = 140, so even 1 more is over the 100 cap.
    expect((await service.evaluate('o1', spend(1), NOW)).verdict).toBe('queue');
  });

  it('does not count a rejected spend', async () => {
    const { service } = build();
    await service.setPolicy('o1', 'ads', { autonomy: 'auto', spendCapPerPeriod: 100 });
    await service.evaluate('o1', spend(90), NOW);
    const queued = await service.evaluate('o1', spend(50), NOW);
    await service.reject('o1', queued.id, NOW);
    expect((await service.evaluate('o1', spend(10), NOW)).verdict).toBe('execute');
  });

  it('resets the cap at the start of a new calendar month', async () => {
    const { service } = build();
    await service.setPolicy('o1', 'ads', { autonomy: 'auto', spendCapPerPeriod: 100 });
    await service.evaluate('o1', spend(90), new Date('2026-11-30T12:00:00Z'));
    expect((await service.evaluate('o1', spend(90), NOW)).verdict).toBe('execute');
  });

  it('lets only one of two simultaneous spends squeeze under the cap', async () => {
    const { service } = build();
    await service.setPolicy('o1', 'ads', { autonomy: 'auto', spendCapPerPeriod: 100 });
    const results = await Promise.all([
      service.evaluate('o1', spend(60), NOW),
      service.evaluate('o1', spend(60), NOW),
    ]);
    const verdicts = results.map((r) => r.verdict).sort();
    expect(verdicts).toEqual(['execute', 'queue']);
  });
});

describe('AgentGuardService - the approval inbox', () => {
  it('approves a pending action once, then refuses to decide it again', async () => {
    const { service } = build();
    const out = await service.evaluate('o1', { category: 'ads', kind: 'message', summary: 'email' }, NOW);
    const approved = await service.approve('o1', out.id, NOW);
    expect(approved.status).toBe('approved');
    expect(approved.decidedAt?.getTime()).toBe(NOW.getTime());
    await expect(service.approve('o1', out.id, NOW)).rejects.toBeInstanceOf(ConflictException);
    await expect(service.reject('o1', out.id, NOW)).rejects.toBeInstanceOf(ConflictException);
  });

  it('never reveals or lets another owner decide your action', async () => {
    const { service } = build();
    const out = await service.evaluate('o1', { category: 'ads', kind: 'other', summary: 'x' }, NOW);
    await expect(service.approve('o2', out.id, NOW)).rejects.toBeInstanceOf(NotFoundException);
    expect(await service.listPending('o2', NOW)).toEqual([]);
  });

  it('lists only live pending actions, newest first', async () => {
    const { service } = build();
    const a = await service.evaluate('o1', { category: 'ads', kind: 'other', summary: 'first' }, NOW);
    const b = await service.evaluate('o1', { category: 'ads', kind: 'other', summary: 'second' }, new Date(NOW.getTime() + 1000));
    await service.approve('o1', a.id, NOW);
    const pending = await service.listPending('o1', NOW);
    expect(pending.map((p) => p.id)).toEqual([b.id]);
  });

  it('expires an action nobody decided within seven days, and will not approve it late', async () => {
    const { service, actionRows } = build();
    const out = await service.evaluate('o1', { category: 'ads', kind: 'other', summary: 'x' }, NOW);
    const later = new Date(NOW.getTime() + 8 * DAY);
    await expect(service.approve('o1', out.id, later)).rejects.toBeInstanceOf(ConflictException);
    expect(actionRows[0].status).toBe('expired');
  });

  it('drops expired items from the inbox and marks them expired', async () => {
    const { service, actionRows } = build();
    await service.evaluate('o1', { category: 'ads', kind: 'other', summary: 'x' }, NOW);
    const later = new Date(NOW.getTime() + 8 * DAY);
    expect(await service.listPending('o1', later)).toEqual([]);
    expect(actionRows[0].status).toBe('expired');
  });

  it('closes the loop: only an approved action can be marked executed', async () => {
    const { service } = build();
    const out = await service.evaluate('o1', { category: 'ads', kind: 'other', summary: 'x' }, NOW);
    await expect(service.markExecuted('o1', out.id)).rejects.toBeInstanceOf(ConflictException);
    await service.approve('o1', out.id, NOW);
    const done = await service.markExecuted('o1', out.id);
    expect(done.status).toBe('executed');
  });
});

describe('AgentGuardService - bad input', () => {
  it('refuses a spend with no amount and records nothing', async () => {
    const { service, actionRows } = build();
    await expect(
      service.evaluate('o1', { category: 'ads', kind: 'spend', summary: 'x' }, NOW),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(actionRows).toHaveLength(0);
  });

  it('refuses a malformed category everywhere it is accepted', async () => {
    const { service } = build();
    await expect(service.setPolicy('o1', 'Bad Category', {})).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.evaluate('o1', { category: 'Bad Category', kind: 'other', summary: 'x' }, NOW),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
