import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Organization } from '../tenancy/entities/organization.entity';
import { PlansModule } from '../plans/plans.module';
import { TenancyModule } from '../tenancy/tenancy.module';
import { UsageEvent } from './entities/usage-event.entity';
import { MeteringController } from './metering.controller';
import { MeteringService } from './metering.service';

// Exports the service: every module that does something costly asks it first.
@Module({
  imports: [TypeOrmModule.forFeature([UsageEvent, Organization]), PlansModule, TenancyModule],
  controllers: [MeteringController],
  providers: [MeteringService],
  exports: [MeteringService],
})
export class MeteringModule {}
