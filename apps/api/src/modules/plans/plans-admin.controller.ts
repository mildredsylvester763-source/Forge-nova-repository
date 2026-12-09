import { Body, Controller, Get, Param, ParseUUIDPipe, Put, UseGuards } from '@nestjs/common';
import { PlansAdminService } from './plans-admin.service';
import { PlatformAdminGuard } from './platform-admin.guard';
import { SetOrganizationPlanDto, UpsertPlanDto } from './dto/plans.dto';

// The owner's back-office. Every route is for the platform admin only.
@Controller('platform')
@UseGuards(PlatformAdminGuard)
export class PlansAdminController {
  constructor(private readonly admin: PlansAdminService) {}

  @Get('plans')
  list() {
    return this.admin.listPlans();
  }

  @Put('plans/:key')
  upsert(@Param('key') key: string, @Body() dto: UpsertPlanDto) {
    return this.admin.upsertPlan(key, dto);
  }

  @Put('organizations/:orgId/plan')
  setPlan(@Param('orgId', ParseUUIDPipe) orgId: string, @Body() dto: SetOrganizationPlanDto) {
    return this.admin.setOrganizationPlan(orgId, dto.planKey ?? null);
  }
}
