import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../auth/entities/user.entity';
import { Organization } from './entities/organization.entity';
import { Business } from './entities/business.entity';
import { Membership } from './entities/membership.entity';
import { PLAN_CATALOG, TenancyService } from './tenancy.service';
import { TenancyController } from './tenancy.controller';

// The plan catalog below resolves no plans yet. When the owner-edited plan
// tables exist, replace this one provider with a real catalog; nothing else
// changes. Until then an organization cannot add members (safe default).
@Module({
  imports: [TypeOrmModule.forFeature([Organization, Business, Membership, User])],
  controllers: [TenancyController],
  providers: [TenancyService, { provide: PLAN_CATALOG, useValue: { getPlan: async () => null } }],
  exports: [TenancyService],
})
export class TenancyModule {}
