import { Controller, ForbiddenException, Get, NotFoundException, Param, ParseUUIDPipe, Request } from '@nestjs/common';
import { TenancyService } from '../tenancy/tenancy.service';
import { can } from '../tenancy/engine/roles';
import { MeteringService } from './metering.service';

// Usage reveals what the business spends, so only people who manage members
// (owner and admin) may see it. Reading only: nothing here lets a client
// record or change usage.
@Controller('organizations')
export class MeteringController {
  constructor(
    private readonly metering: MeteringService,
    private readonly tenancy: TenancyService,
  ) {}

  @Get(':orgId/usage')
  async usage(@Request() req: any, @Param('orgId', ParseUUIDPipe) orgId: string) {
    const role = await this.tenancy.roleOf(req.user.id, orgId);
    if (!role) throw new NotFoundException('organization not found');
    if (!can(role, 'members.manage')) throw new ForbiddenException('your role does not allow this');
    return this.metering.usageSummary(orgId);
  }
}
