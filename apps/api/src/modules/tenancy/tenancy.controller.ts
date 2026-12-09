import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Request,
} from '@nestjs/common';
import { TenancyService } from './tenancy.service';
import { AddMemberDto, ChangeRoleDto, CreateBusinessDto, CreateOrganizationDto } from './dto/tenancy.dto';

// Zero-trust entry points: the acting user always comes from the
// authenticated request, never from the body.
@Controller('organizations')
export class TenancyController {
  constructor(private readonly tenancy: TenancyService) {}

  @Post()
  create(@Request() req: any, @Body() dto: CreateOrganizationDto) {
    return this.tenancy.createOrganization(req.user.id, dto);
  }

  @Get()
  listMine(@Request() req: any) {
    return this.tenancy.listMine(req.user.id);
  }

  @Post(':orgId/businesses')
  createBusiness(
    @Request() req: any,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body() dto: CreateBusinessDto,
  ) {
    return this.tenancy.createBusiness(req.user.id, orgId, dto);
  }

  @Get(':orgId/businesses')
  listBusinesses(@Request() req: any, @Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.tenancy.listBusinesses(req.user.id, orgId);
  }

  @Get(':orgId/members')
  listMembers(@Request() req: any, @Param('orgId', ParseUUIDPipe) orgId: string) {
    return this.tenancy.listMembers(req.user.id, orgId);
  }

  @Post(':orgId/members')
  addMember(
    @Request() req: any,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Body() dto: AddMemberDto,
  ) {
    return this.tenancy.addMemberByEmail(req.user.id, orgId, dto);
  }

  @Patch(':orgId/members/:userId')
  changeRole(
    @Request() req: any,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() dto: ChangeRoleDto,
  ) {
    return this.tenancy.changeRole(req.user.id, orgId, userId, dto.role);
  }

  @Delete(':orgId/members/:userId')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeMember(
    @Request() req: any,
    @Param('orgId', ParseUUIDPipe) orgId: string,
    @Param('userId', ParseUUIDPipe) userId: string,
  ) {
    return this.tenancy.removeMember(req.user.id, orgId, userId);
  }
}
