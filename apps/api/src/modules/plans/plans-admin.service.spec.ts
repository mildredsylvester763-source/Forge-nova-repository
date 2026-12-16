import { BadRequestException, NotFoundException } from '@nestjs/common';
import { fakeRepo } from '../../common/testing/fake-repository';
import { Organization } from '../tenancy/entities/organization.entity';
import { Plan } from './entities/plan.entity';
import { PlanFeature } from './entities/plan-feature.entity';
import { PlanQuota } from './entities/plan-quota.entity';
import { PlansAdminService } from './plans-admin.service';

function build() {
  const plans = fakeRepo<Plan>();
  const features = fakeRepo<PlanFeature>();
  const quotas = fakeRepo<PlanQuota>();
  const orgs = fakeRepo<Organization>();
  const removeFrom = (rows: any[]) =>
    jest.fn(async (list: any[]) => {
      for (const item of list) {
        const index = rows.indexOf(item);
        if (index >= 0) rows.splice(index, 1);
      }
      return list;
    });
  (features.repo as any).remove = removeFrom(features.rows);
  (quotas.repo as any).remove = removeFrom(quotas.rows);
  const byEntity = new Map<any, any>([
    [Plan, plans.repo],
    [PlanFeature, features.repo],
    [PlanQuota, quotas.repo],
  ]);
  (plans.repo as any).manager = {
    transaction: async (work: any) => work({ getRepository: (entity: any) => byEntity.get(entity) }),
  };
  const service = new PlansAdminService(plans.repo, features.repo, quotas.repo, orgs.repo);
  return { service, plans, features, quotas, orgs };
}

// Invented fixture values, not real plans.
const dto = (over: Record<string, any> = {}): any => ({
  name: 'Test Plan',
  seats: 1,
  features: ['video_ads'],
  quotas: [{ driver: 'llm_tokens', allowance: 100, onLimit: 'hard-stop' }],
  ...over,
});

describe('PlansAdminService.upsertPlan', () => {
  it('creates a plan with its features and quotas, and lists it', async () => {
    const { service } = build();
    const view = await service.upsertPlan('test-plan', dto({ sortOrder: 2 }));
    expect(view).toMatchObject({ key: 'test-plan', name: 'Test Plan', seats: 1, sortOrder: 2, active: true });
    expect(view.features).toEqual(['video_ads']);
    expect(view.quotas).toEqual([
      { driver: 'llm_tokens', allowance: 100, onLimit: 'hard-stop', warnAtPercent: null },
    ]);
    expect(await service.listPlans()).toHaveLength(1);
  });

  it('replaces the old features and quotas on a second save', async () => {
    const { service, features, quotas } = build();
    await service.upsertPlan('p', dto({ features: ['a_one', 'b_two'] }));
    const view = await service.upsertPlan(
      'p',
      dto({ features: ['b_two', 'c_three'], quotas: [{ driver: 'messages', allowance: 5, onLimit: 'allow-overage' }] }),
    );
    expect(view.features).toEqual(['b_two', 'c_three']);
    expect(features.rows).toHaveLength(2);
    expect(quotas.rows).toHaveLength(1);
    expect(view.quotas[0].driver).toBe('messages');
  });

  it('keeps sort order and active when an update leaves them out', async () => {
    const { service } = build();
    await service.upsertPlan('p', dto({ sortOrder: 5, active: false }));
    const view = await service.upsertPlan('p', dto());
    expect(view.sortOrder).toBe(5);
    expect(view.active).toBe(false);
  });

  it('stores unlimited as null and a no-seat-limit plan as null seats', async () => {
    const { service } = build();
    const view = await service.upsertPlan(
      'big',
      dto({ seats: null, quotas: [{ driver: 'gpu_seconds', allowance: null, onLimit: 'hard-stop' }] }),
    );
    expect(view.seats).toBeNull();
    expect(view.quotas[0].allowance).toBeNull();
  });

  it('refuses bad input and saves nothing at all', async () => {
    const { service, plans } = build();
    await expect(service.upsertPlan('Bad Key', dto())).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.upsertPlan('p', dto({ quotas: [{ driver: 'llm_tokens', allowance: -1, onLimit: 'hard-stop' }] })),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.upsertPlan(
        'p',
        dto({
          quotas: [
            { driver: 'llm_tokens', allowance: 1, onLimit: 'hard-stop' },
            { driver: 'llm_tokens', allowance: 2, onLimit: 'hard-stop' },
          ],
        }),
      ),
    ).rejects.toThrow('listed twice');
    await expect(service.upsertPlan('p', dto({ features: ['x_a', 'x_a'] }))).rejects.toThrow('listed twice');
    await expect(
      service.upsertPlan('p', dto({ quotas: [{ driver: 'messages', allowance: 1, onLimit: 'hard-stop', warnAtPercent: 150 }] })),
    ).rejects.toThrow('warnAtPercent');
    expect(plans.rows).toHaveLength(0);
  });
});

describe('PlansAdminService.setOrganizationPlan', () => {
  it('puts an organization on an active plan and can take it off again', async () => {
    const { service, orgs } = build();
    orgs.rows.push({ id: 'o1', name: 'Acme', ownerUserId: 'u1', planKey: null } as Organization);
    await service.upsertPlan('p', dto());
    expect((await service.setOrganizationPlan('o1', 'p')).planKey).toBe('p');
    expect((await service.setOrganizationPlan('o1', null)).planKey).toBeNull();
  });

  it('refuses an unknown plan, a plan closed to new customers and an unknown organization', async () => {
    const { service, orgs } = build();
    orgs.rows.push({ id: 'o1', name: 'Acme', ownerUserId: 'u1', planKey: null } as Organization);
    await service.upsertPlan('closed', dto({ active: false }));
    await expect(service.setOrganizationPlan('o1', 'missing')).rejects.toBeInstanceOf(NotFoundException);
    await expect(service.setOrganizationPlan('o1', 'closed')).rejects.toBeInstanceOf(BadRequestException);
    await expect(service.setOrganizationPlan('nope', null)).rejects.toBeInstanceOf(NotFoundException);
  });
});
