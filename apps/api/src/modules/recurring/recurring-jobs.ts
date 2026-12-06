// ============================================================================
// FILE: /apps/api/src/modules/recurring/recurring-jobs.ts
// ============================================================================
// Registers the recurring-invoice sweep with the scheduler and declares it
// as a system job. This is the first piece of the platform that runs
// without anyone pressing a button: every 15 minutes the scheduler asks
// the recurring module to invoice whatever is due.

import { Injectable, OnModuleInit } from '@nestjs/common';
import { JobHandlerRegistry } from '../scheduler/job-handler.registry';
import { SchedulerService } from '../scheduler/scheduler.service';
import { RecurringService } from './recurring.service';

export const RECURRING_RUN_DUE_JOB = 'recurring.run-due';
const RUN_DUE_INTERVAL_MS = 15 * 60_000;

@Injectable()
export class RecurringJobs implements OnModuleInit {
  constructor(
    private readonly registry: JobHandlerRegistry,
    private readonly scheduler: SchedulerService,
    private readonly recurring: RecurringService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.registry.register(RECURRING_RUN_DUE_JOB, async () => {
      await this.recurring.runDueForAllUsers();
    });
    await this.scheduler.ensureSystemJob({
      name: RECURRING_RUN_DUE_JOB,
      dedupeKey: RECURRING_RUN_DUE_JOB,
      intervalMs: RUN_DUE_INTERVAL_MS,
    });
  }
}
