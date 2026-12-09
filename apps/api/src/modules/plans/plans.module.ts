import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../auth/entities/user.entity';
import { Organization } from '../tenancy/entities/organization.entity';
import { Plan } from './entities/plan.entity';
import { PlanFeature } from './entities/plan-feature.entity';
import { PlanQuota } from './entities/plan-quota.entity';
import { DbPlanCatalog } from './db-plan-catalog';
import { PLAN_CATALOG } from './plan-catalog';
import { PlansAdminService } from './plans-admin.service';
import { PlansAdminController } from './plans-admin.controller';
import { PlatformAdminGuard } from './platform-admin.guard';

// Exports the plan catalog so anything that needs to know what a plan
// allows (tenancy seats, the usage meter) reads the owner's real tables.
@Module({
  imports: [TypeOrmModule.forFeature([Plan, PlanFeature, PlanQuota, Organization, User])],
  controllers: [PlansAdminController],
  providers: [
    PlansAdminService,
    PlatformAdminGuard,
    DbPlanCatalog,
    { provide: PLAN_CATALOG, useExisting: DbPlanCatalog },
  ],
  exports: [PLAN_CATALOG],
})
export class PlansModule {}
