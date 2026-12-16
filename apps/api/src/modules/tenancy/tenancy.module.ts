import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { User } from '../auth/entities/user.entity';
import { PlansModule } from '../plans/plans.module';
import { Organization } from './entities/organization.entity';
import { Business } from './entities/business.entity';
import { Membership } from './entities/membership.entity';
import { TenancyService } from './tenancy.service';
import { TenancyController } from './tenancy.controller';

// Plans come from the owner-edited plan tables via PlansModule. An
// organization with no plan still cannot add members (safe default).
@Module({
  imports: [TypeOrmModule.forFeature([Organization, Business, Membership, User]), PlansModule],
  controllers: [TenancyController],
  providers: [TenancyService],
  exports: [TenancyService],
})
export class TenancyModule {}
