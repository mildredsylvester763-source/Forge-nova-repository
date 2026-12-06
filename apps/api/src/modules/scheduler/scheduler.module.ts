// ============================================================================
// FILE: /apps/api/src/modules/scheduler/scheduler.module.ts
// ============================================================================
// Exports the registry and the service so any feature module can say "run
// this on a schedule" by registering a handler and declaring a system job.

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ScheduledJob } from './entities/scheduled-job.entity';
import { JobHandlerRegistry } from './job-handler.registry';
import { JobRunnerService } from './job-runner.service';
import { SchedulerService } from './scheduler.service';

@Module({
  imports: [TypeOrmModule.forFeature([ScheduledJob])],
  providers: [JobHandlerRegistry, JobRunnerService, SchedulerService],
  exports: [JobHandlerRegistry, SchedulerService],
})
export class SchedulerModule {}
