// ============================================================================
// FILE: /apps/api/src/modules/recurring/recurring.module.ts
// ============================================================================

import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RecurringInvoiceProfile } from './entities/recurring-invoice-profile.entity';
import { RecurringService } from './recurring.service';
import { RecurringController } from './recurring.controller';
import { RecurringJobs } from './recurring-jobs';
import { InvoicesModule } from '../invoices/invoices.module';
import { SchedulerModule } from '../scheduler/scheduler.module';

@Module({
  imports: [TypeOrmModule.forFeature([RecurringInvoiceProfile]), InvoicesModule, SchedulerModule],
  controllers: [RecurringController],
  providers: [RecurringService, RecurringJobs],
})
export class RecurringModule {}
