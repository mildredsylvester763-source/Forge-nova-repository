// ============================================================================
// FILE: /apps/api/src/modules/metering/metering.service.ts
// ============================================================================
// The usage meter (FEAT-111) joined to the plan rules (FEAT-112). Any module
// about to do something costly calls consume() FIRST: it looks up the
// organization's plan, totals what has been used this calendar month, asks
// the entitlement rules whether this much more is allowed, and only if so
// records it. The caller must do the work only when `allowed` is true.
//
// Zero-trust: usage is recorded by server code only. There is deliberately no
// endpoint that lets a client report its own usage.
//
// An organization with no plan gets nothing (blocked), the same safe default
// used everywhere: a forgotten plan assignment must never mean free access.
//
// Known limits, stated plainly:
//   - Calls for the same organization and driver are serialized inside one
//     running instance, but two separate instances could still race.
//   - The monthly total is summed from raw events on every call. That is
//     correct and fine at modest volume; at large volume it should become a
//     running monthly total.
//   - Periods are calendar months in UTC, matching the agent guard.

import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { KeyedLock } from '../../common/keyed-lock';
import { periodStart } from '../agent-guard/engine/guard-decision';
import { Organization } from '../tenancy/entities/organization.entity';
import {
  METERED_DRIVERS,
  MeteredDriver,
  UsageVerdict,
  checkUsage,
  isFeatureOn,
} from '../plans/engine/entitlements';
import { PLAN_CATALOG, PlanCatalog } from '../plans/plan-catalog';
import { UsageEvent } from './entities/usage-event.entity';

export interface ConsumeOptions {
  source: string; // which feature is spending, e.g. "video_ads"
  businessId?: string | null;
}

export interface ConsumeResult extends UsageVerdict {
  recorded: boolean;
  driver: MeteredDriver;
  units: number;
}

export interface UsageSummary {
  planKey: string | null;
  periodStart: string;
  drivers: Array<{
    driver: MeteredDriver;
    used: number;
    allowance: number | null;
    remaining: number | null;
    onLimit: string;
  }>;
}

@Injectable()
export class MeteringService {
  private readonly lock = new KeyedLock();

  constructor(
    @InjectRepository(UsageEvent) private readonly events: Repository<UsageEvent>,
    @InjectRepository(Organization) private readonly organizations: Repository<Organization>,
    @Inject(PLAN_CATALOG) private readonly planCatalog: PlanCatalog,
  ) {}

  async consume(
    organizationId: string,
    driver: MeteredDriver,
    units: number,
    options: ConsumeOptions,
    now: Date = new Date(),
  ): Promise<ConsumeResult> {
    const org = await this.getOrganization(organizationId);
    return this.lock.run(organizationId + ':' + driver, async () => {
      const plan = org.planKey ? await this.planCatalog.getPlan(org.planKey) : null;
      if (!plan) {
        return {
          allowed: false,
          verdict: 'blocked',
          remaining: 0,
          overageUnits: 0,
          reason: 'this organization has no active plan',
          recorded: false,
          driver,
          units,
        } as ConsumeResult;
      }

      const used = await this.sumSince(organizationId, driver, periodStart(now));
      const verdict = checkUsage(plan, driver, used, units);
      if (!verdict.allowed) {
        return { ...verdict, recorded: false, driver, units };
      }

      await this.events.save(
        this.events.create({
          organizationId,
          businessId: options.businessId ?? null,
          driver,
          units,
          overageUnits: verdict.overageUnits,
          source: options.source,
          createdAt: now,
        }),
      );
      return { ...verdict, recorded: true, driver, units };
    });
  }

  // Is a feature switched on for this organization's plan?
  async featureOn(organizationId: string, featureKey: string): Promise<boolean> {
    const org = await this.getOrganization(organizationId);
    const plan = org.planKey ? await this.planCatalog.getPlan(org.planKey) : null;
    return isFeatureOn(plan, featureKey);
  }

  async usageSummary(organizationId: string, now: Date = new Date()): Promise<UsageSummary> {
    const org = await this.getOrganization(organizationId);
    const start = periodStart(now);
    const plan = org.planKey ? await this.planCatalog.getPlan(org.planKey) : null;
    if (!plan) return { planKey: null, periodStart: start.toISOString(), drivers: [] };

    const drivers: UsageSummary['drivers'] = [];
    for (const driver of METERED_DRIVERS) {
      const quota = plan.quotas[driver];
      if (!quota) continue;
      const used = await this.sumSince(organizationId, driver, start);
      drivers.push({
        driver,
        used,
        allowance: quota.allowance,
        remaining: quota.allowance === null ? null : Math.max(0, quota.allowance - used),
        onLimit: quota.onLimit,
      });
    }
    return { planKey: plan.key, periodStart: start.toISOString(), drivers };
  }

  // Total units used by an organization for one driver since a moment.
  private async sumSince(organizationId: string, driver: MeteredDriver, since: Date): Promise<number> {
    const raw = await this.events
      .createQueryBuilder('e')
      .select('COALESCE(SUM(e.units), 0)', 'total')
      .where('e."organizationId" = :organizationId AND e."driver" = :driver AND e."createdAt" >= :since', {
        organizationId,
        driver,
        since,
      })
      .getRawOne();
    return Number(raw?.total ?? 0);
  }

  private async getOrganization(organizationId: string): Promise<Organization> {
    const org = await this.organizations.findOne({ where: { id: organizationId } });
    if (!org) throw new NotFoundException('organization not found');
    return org;
  }
}
