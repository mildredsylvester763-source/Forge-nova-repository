// ============================================================================
// FILE: /apps/api/src/modules/plans/db-plan-catalog.ts
// ============================================================================
// Reads plans from the owner-edited tables and turns them into the
// PlanDefinition the entitlement rules understand. A plan that no longer
// accepts new customers (active=false) still resolves, so people already on
// it keep what they have.

import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Plan } from './entities/plan.entity';
import { PlanFeature } from './entities/plan-feature.entity';
import { PlanQuota } from './entities/plan-quota.entity';
import { PlanCatalog } from './plan-catalog';
import { LimitBehavior, METERED_DRIVERS, MeteredDriver, PlanDefinition, QuotaRule } from './engine/entitlements';

@Injectable()
export class DbPlanCatalog implements PlanCatalog {
  constructor(
    @InjectRepository(Plan) private readonly plans: Repository<Plan>,
    @InjectRepository(PlanFeature) private readonly features: Repository<PlanFeature>,
    @InjectRepository(PlanQuota) private readonly quotas: Repository<PlanQuota>,
  ) {}

  async getPlan(planKey: string): Promise<PlanDefinition | null> {
    const plan = await this.plans.findOne({ where: { key: planKey } });
    if (!plan) return null;
    const featureRows = await this.features.find({ where: { planKey } });
    const quotaRows = await this.quotas.find({ where: { planKey } });

    const quotas: Partial<Record<MeteredDriver, QuotaRule>> = {};
    for (const row of quotaRows) {
      if (!METERED_DRIVERS.includes(row.driver as MeteredDriver)) continue;
      quotas[row.driver as MeteredDriver] = {
        allowance: row.allowance,
        onLimit: row.onLimit as LimitBehavior,
        ...(row.warnAtPercent != null ? { warnAtPercent: row.warnAtPercent } : {}),
      };
    }

    return {
      key: plan.key,
      name: plan.name,
      seats: plan.seats,
      features: featureRows.map((f) => f.featureKey),
      quotas,
    };
  }
}
