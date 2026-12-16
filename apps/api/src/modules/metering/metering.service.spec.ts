import { NotFoundException } from '@nestjs/common';
import { fakeRepo } from '../../common/testing/fake-repository';
import { Organization } from '../tenancy/entities/organization.entity';
import { PlanDefinition } from '../plans/engine/entitlements';
import { UsageEvent } from './entities/usage-event.entity';
import { MeteringService } from './metering.service';

const NOW = new Date('2026-12-16T12:00:00.000Z');

// Invented fixture, not a real plan.
const plan: PlanDefinition = {
  key: 'test-plan',
  name: 'Test Plan',
  seats: 3,
  features: ['video_ads'],
  quotas: {
    llm_tokens: { allowance: 100, onLimit: 'hard-stop' },
    messages: { allowance: 10, onLimit: 'allow-overage' },
    video_minutes: { allowance: 5, onLimit: 'ask-upgrade' },
    gpu_seconds: { allowance: null, onLimit: 'hard-stop' },
  },
};

function build(withPlan: PlanDefinition | null = plan, orgPlanKey: string | null = withPlan ? withPlan.key : null) {
  const events = fakeRepo<UsageEvent>();
  const orgs = fakeRepo<Organization>();
  orgs.rows.push({ id: 'org1', name: 'Acme', ownerUserId: 'u1', planKey: orgPlanKey } as Organization);
  const catalog = {
    getPlan: jest.fn(async (key: string) => (withPlan && withPlan.key === key ? withPlan : null)),
  };
  const service = new MeteringService(events.repo, orgs.repo, catalog);
  // The monthly total is a SQL query in production (not exercised here); in
  // these tests it is computed from the same rows the service writes.
  jest.spyOn(service as any, 'sumSince').mockImplementation(async (org: string, driver: string, since: Date) =>
    events.rows
      .filter((r) => r.organizationId === org && r.driver === driver && r.createdAt >= since)
      .reduce((sum, r) => sum + r.units, 0),
  );
  return { service, events, orgs, catalog };
}

const opts = { source: 'test_feature', businessId: 'biz1' };

describe('MeteringService.consume - allowed', () => {
  it('records usage within the allowance with its source and business', async () => {
    const { service, events } = build();
    const r = await service.consume('org1', 'llm_tokens', 40, opts, NOW);
    expect(r.allowed).toBe(true);
    expect(r.recorded).toBe(true);
    expect(r.remaining).toBe(60);
    expect(events.rows).toHaveLength(1);
    expect(events.rows[0]).toMatchObject({
      organizationId: 'org1',
      businessId: 'biz1',
      driver: 'llm_tokens',
      units: 40,
      source: 'test_feature',
    });
  });

  it('adds up across calls within the same month', async () => {
    const { service } = build();
    await service.consume('org1', 'llm_tokens', 40, opts, NOW);
    const second = await service.consume('org1', 'llm_tokens', 50, opts, NOW);
    expect(second.allowed).toBe(true);
    expect(second.remaining).toBe(10);
  });

  it('unlimited drivers always allow and still record', async () => {
    const { service, events } = build();
    const r = await service.consume('org1', 'gpu_seconds', 1_000_000, opts, NOW);
    expect(r.allowed).toBe(true);
    expect(events.rows).toHaveLength(1);
  });
});

describe('MeteringService.consume - at the limit', () => {
  it('a hard stop refuses and records nothing', async () => {
    const { service, events } = build();
    await service.consume('org1', 'llm_tokens', 90, opts, NOW);
    const r = await service.consume('org1', 'llm_tokens', 20, opts, NOW);
    expect(r.allowed).toBe(false);
    expect(r.recorded).toBe(false);
    expect(r.verdict).toBe('blocked');
    expect(events.rows).toHaveLength(1);
  });

  it('ask-upgrade refuses and says so', async () => {
    const { service } = build();
    const r = await service.consume('org1', 'video_minutes', 6, opts, NOW);
    expect(r.allowed).toBe(false);
    expect(r.verdict).toBe('ask-upgrade');
  });

  it('allow-overage lets it through, records it and counts the extra units for billing', async () => {
    const { service, events } = build();
    await service.consume('org1', 'messages', 8, opts, NOW);
    const r = await service.consume('org1', 'messages', 5, opts, NOW);
    expect(r.allowed).toBe(true);
    expect(r.verdict).toBe('overage');
    expect(r.overageUnits).toBe(3);
    expect(events.rows[1].overageUnits).toBe(3);
  });

  it('starts fresh in a new calendar month', async () => {
    const { service } = build();
    await service.consume('org1', 'llm_tokens', 100, opts, new Date('2026-11-30T12:00:00Z'));
    const december = await service.consume('org1', 'llm_tokens', 100, opts, NOW);
    expect(december.allowed).toBe(true);
  });

  it('lets only one of two simultaneous requests use the last of the allowance', async () => {
    const { service, events } = build();
    const results = await Promise.all([
      service.consume('org1', 'llm_tokens', 60, opts, NOW),
      service.consume('org1', 'llm_tokens', 60, opts, NOW),
    ]);
    expect(results.filter((r) => r.allowed)).toHaveLength(1);
    expect(events.rows).toHaveLength(1);
  });
});

describe('MeteringService.consume - safe defaults', () => {
  it('blocks an organization with no plan, recording nothing', async () => {
    const { service, events } = build(null, null);
    const r = await service.consume('org1', 'llm_tokens', 1, opts, NOW);
    expect(r.allowed).toBe(false);
    expect(r.reason).toContain('no active plan');
    expect(events.rows).toHaveLength(0);
  });

  it('blocks when the plan key no longer resolves', async () => {
    const { service } = build(plan, 'deleted-plan');
    const r = await service.consume('org1', 'llm_tokens', 1, opts, NOW);
    expect(r.allowed).toBe(false);
  });

  it('blocks a driver the plan has no quota for', async () => {
    const { service } = build();
    const r = await service.consume('org1', 'storage_gb', 1, opts, NOW);
    expect(r.allowed).toBe(false);
    expect(r.recorded).toBe(false);
  });

  it('refuses malformed units and records nothing', async () => {
    const { service, events } = build();
    for (const units of [0, -5, NaN]) {
      const r = await service.consume('org1', 'llm_tokens', units, opts, NOW);
      expect(r.verdict).toBe('invalid');
    }
    expect(events.rows).toHaveLength(0);
  });

  it('says not-found for an organization that does not exist', async () => {
    const { service } = build();
    await expect(service.consume('nope', 'llm_tokens', 1, opts, NOW)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('MeteringService - features and summary', () => {
  it('reports whether a feature is on for the organization\'s plan', async () => {
    const { service } = build();
    expect(await service.featureOn('org1', 'video_ads')).toBe(true);
    expect(await service.featureOn('org1', 'ai_calls')).toBe(false);
  });

  it('says every feature is off when the organization has no plan', async () => {
    const { service } = build(null, null);
    expect(await service.featureOn('org1', 'video_ads')).toBe(false);
  });

  it('summarizes usage against each allowance', async () => {
    const { service } = build();
    await service.consume('org1', 'llm_tokens', 30, opts, NOW);
    const summary = await service.usageSummary('org1', NOW);
    expect(summary.planKey).toBe('test-plan');
    expect(summary.periodStart).toBe('2026-12-01T00:00:00.000Z');
    const llm = summary.drivers.find((d) => d.driver === 'llm_tokens');
    expect(llm).toMatchObject({ used: 30, allowance: 100, remaining: 70, onLimit: 'hard-stop' });
    const gpu = summary.drivers.find((d) => d.driver === 'gpu_seconds');
    expect(gpu?.remaining).toBeNull();
  });

  it('returns an empty summary with no plan', async () => {
    const { service } = build(null, null);
    expect(await service.usageSummary('org1', NOW)).toMatchObject({ planKey: null, drivers: [] });
  });
});
