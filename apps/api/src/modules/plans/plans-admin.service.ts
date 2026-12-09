// ============================================================================
// FILE: /apps/api/src/modules/plans/plans-admin.service.ts
// ============================================================================
// The owner's back-office for plans: define a plan, and put an organization
// on one. Claude never enters plan data; this is where the owner does.
//
// A plan is validated with the same rules the runtime uses before it is
// saved, so a typo (a negative allowance, a duplicate feature) is refused
// instead of reaching a customer. Saving replaces a plan's features and
// quotas inside ONE transaction, so a failure part-way never leaves a plan
// half-written (which would silently take features away from paying people).

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Organization } from '../tenancy/entities/organization.entity';
import { Plan } from './entities/plan.entity';
import { PlanFeature } from './entities/plan-feature.entity';
import { PlanQuota } from './entities/plan-quota.entity';
import { PLAN_KEY_PATTERN, UpsertPlanDto } from './dto/plans.dto';
import { MeteredDriver, PlanDefinition, validatePlanCatalog } from './engine/entitlements';

export interface PlanView {
  key: string;
  name: string;
  seats: number | null;
  sortOrder: number;
  active: boolean;
  features: string[];
  quotas: Array<{ driver: string; allowance: number | null; onLimit: string; warnAtPercent: number | null }>;
}

@Injectable()
export class PlansAdminService {
  constructor(
    @InjectRepository(Plan) private readonly plans: Repository<Plan>,
    @InjectRepository(PlanFeature) private readonly features: Repository<PlanFeature>,
    @InjectRepository(PlanQuota) private readonly quotas: Repository<PlanQuota>,
    @InjectRepository(Organization) private readonly organizations: Repository<Organization>,
  ) {}

  async listPlans(): Promise<PlanView[]> {
    const rows = await this.plans.find({ order: { sortOrder: 'ASC' } });
    const out: PlanView[] = [];
    for (const row of rows) out.push(await this.view(row));
    return out;
  }

  async upsertPlan(key: string, dto: UpsertPlanDto): Promise<PlanView> {
    if (!PLAN_KEY_PATTERN.test(key)) {
      throw new BadRequestException('plan key must be lowercase letters, numbers and hyphens, up to 50 characters');
    }

    const definition: PlanDefinition = {
      key,
      name: dto.name.trim(),
      seats: dto.seats ?? null,
      features: dto.features,
      quotas: {},
    };
    for (const q of dto.quotas) {
      definition.quotas[q.driver as MeteredDriver] = {
        allowance: q.allowance ?? null,
        onLimit: q.onLimit,
        ...(q.warnAtPercent !== undefined ? { warnAtPercent: q.warnAtPercent } : {}),
      };
    }
    if (new Set(dto.quotas.map((q) => q.driver)).size !== dto.quotas.length) {
      throw new BadRequestException('a cost driver is listed twice');
    }
    const problems = validatePlanCatalog([definition]);
    if (problems.length > 0) throw new BadRequestException(problems.join('; '));

    await this.plans.manager.transaction(async (manager) => {
      const planRepo = manager.getRepository(Plan);
      const featureRepo = manager.getRepository(PlanFeature);
      const quotaRepo = manager.getRepository(PlanQuota);

      const row = (await planRepo.findOne({ where: { key } })) ?? planRepo.create({ key });
      row.name = definition.name;
      row.seats = definition.seats;
      row.sortOrder = dto.sortOrder ?? row.sortOrder ?? 0;
      row.active = dto.active ?? row.active ?? true;
      await planRepo.save(row);

      const oldFeatures = await featureRepo.find({ where: { planKey: key } });
      if (oldFeatures.length > 0) await featureRepo.remove(oldFeatures);
      for (const featureKey of definition.features) {
        await featureRepo.save(featureRepo.create({ planKey: key, featureKey }));
      }

      const oldQuotas = await quotaRepo.find({ where: { planKey: key } });
      if (oldQuotas.length > 0) await quotaRepo.remove(oldQuotas);
      for (const q of dto.quotas) {
        await quotaRepo.save(
          quotaRepo.create({
            planKey: key,
            driver: q.driver,
            allowance: q.allowance ?? null,
            onLimit: q.onLimit,
            warnAtPercent: q.warnAtPercent ?? null,
          }),
        );
      }
    });

    const saved = await this.plans.findOne({ where: { key } });
    if (!saved) throw new NotFoundException('plan was not saved');
    return this.view(saved);
  }

  // Puts an organization on a plan, or takes it off with null. Only a plan
  // that exists and is still active can be newly assigned.
  async setOrganizationPlan(organizationId: string, planKey: string | null): Promise<Organization> {
    const org = await this.organizations.findOne({ where: { id: organizationId } });
    if (!org) throw new NotFoundException('organization not found');
    if (planKey !== null) {
      const plan = await this.plans.findOne({ where: { key: planKey } });
      if (!plan) throw new NotFoundException('no plan with that key');
      if (!plan.active) throw new BadRequestException('that plan is not open to new customers');
    }
    org.planKey = planKey;
    return this.organizations.save(org);
  }

  private async view(row: Plan): Promise<PlanView> {
    const features = await this.features.find({ where: { planKey: row.key } });
    const quotas = await this.quotas.find({ where: { planKey: row.key } });
    return {
      key: row.key,
      name: row.name,
      seats: row.seats,
      sortOrder: row.sortOrder,
      active: row.active,
      features: features.map((f) => f.featureKey).sort(),
      quotas: quotas
        .map((q) => ({ driver: q.driver, allowance: q.allowance, onLimit: q.onLimit, warnAtPercent: q.warnAtPercent }))
        .sort((a, b) => a.driver.localeCompare(b.driver)),
    };
  }
}
