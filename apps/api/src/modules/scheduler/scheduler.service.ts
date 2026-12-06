// ============================================================================
// FILE: /apps/api/src/modules/scheduler/scheduler.service.ts
// ============================================================================
// How a module declares work that should recur forever ("system jobs").
// ensureSystemJob is safe to call on every boot from every instance: the
// job is identified by dedupeKey, so it is created once, and a later change
// to its interval is picked up without resetting its schedule. It never
// throws - scheduling trouble must not stop the application from starting.

import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Repository } from 'typeorm';
import { ScheduledJob } from './entities/scheduled-job.entity';
import { validateIntervalMs } from './engine/job-schedule';

export interface SystemJobSpec {
  name: string;
  dedupeKey: string;
  intervalMs: number;
  payload?: Record<string, any>;
  maxAttempts?: number;
}

const OVERDUE_GRACE_MS = 5 * 60_000;

@Injectable()
export class SchedulerService {
  private readonly logger = new Logger(SchedulerService.name);

  constructor(
    @InjectRepository(ScheduledJob)
    private readonly jobs: Repository<ScheduledJob>,
  ) {}

  async ensureSystemJob(spec: SystemJobSpec): Promise<void> {
    try {
      const verdict = validateIntervalMs(spec.intervalMs);
      if (!verdict.ok) {
        this.logger.error('System job "' + spec.name + '" not scheduled: ' + verdict.reason);
        return;
      }

      const existing = await this.jobs.findOne({ where: { dedupeKey: spec.dedupeKey } });
      if (existing) {
        if (existing.intervalMs !== spec.intervalMs || existing.name !== spec.name) {
          await this.jobs.update(existing.id, { intervalMs: spec.intervalMs, name: spec.name });
        }
        return;
      }

      await this.jobs.save(
        this.jobs.create({
          name: spec.name,
          dedupeKey: spec.dedupeKey,
          payload: spec.payload ?? {},
          runAt: new Date(),
          intervalMs: spec.intervalMs,
          status: 'pending',
          attempts: 0,
          maxAttempts: spec.maxAttempts ?? 5,
        }),
      );
    } catch (error) {
      // Two instances booting together can both try to create the same job;
      // the unique dedupeKey makes the loser fail here, which is expected
      // and harmless. Anything else is logged, never thrown.
      this.logger.warn(
        'Could not ensure system job "' + spec.name + '": ' + (error instanceof Error ? error.message : String(error)),
      );
    }
  }

  // A cheap health read: how much work is waiting, running, dead, or late.
  async getHealth(now: Date = new Date()): Promise<{ pending: number; running: number; failed: number; overdue: number }> {
    const [pending, running, failed, overdue] = await Promise.all([
      this.jobs.count({ where: { status: 'pending' } }),
      this.jobs.count({ where: { status: 'running' } }),
      this.jobs.count({ where: { status: 'failed' } }),
      this.jobs.count({
        where: { status: 'pending', runAt: LessThan(new Date(now.getTime() - OVERDUE_GRACE_MS)) },
      }),
    ]);
    return { pending, running, failed, overdue };
  }
}
