// ============================================================================
// FILE: /apps/api/src/modules/scheduler/job-runner.service.ts
// ============================================================================
// The loop that makes the platform act on its own. Every poll it looks for
// jobs that are due (or whose previous runner died mid-job and let its
// lease expire), claims each one atomically, runs the registered handler,
// and records the outcome using the pure rules in ./engine/job-schedule.
//
// Safe with several app instances running at once: a job is claimed with a
// single conditional UPDATE (only succeeds while the job is unlocked or its
// lease has expired), so exactly one instance wins each job. The outcome
// write is also conditional on this instance still holding the lock, so a
// runner that took too long and lost its lease cannot overwrite the result
// of whoever took over.
//
// Known limits, stated rather than hidden:
//   - A handler that outlives the lease cannot be cancelled (JavaScript has
//     no way to stop a running promise). The timeout below frees the job
//     for retry, but the slow handler may still finish in the background.
//     Handlers should be idempotent and finish well inside the lease.
//   - Disabled automatically when NODE_ENV is 'test', or when
//     SCHEDULER_ENABLED is set to 'false' (for example on a web-only
//     instance while a separate worker instance runs the jobs).

import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, LessThanOrEqual, Repository } from 'typeorm';
import { randomUUID } from 'crypto';
import { ScheduledJob } from './entities/scheduled-job.entity';
import { JobHandlerRegistry } from './job-handler.registry';
import { RunOutcome, leaseExpiry, planAfterRun } from './engine/job-schedule';

const LEASE_MS = 10 * 60_000;
const HANDLER_TIMEOUT_MS = 9 * 60_000;
const BATCH_SIZE = 20;
const DEFAULT_POLL_MS = 15_000;

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('handler timed out after ' + ms + 'ms')), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

@Injectable()
export class JobRunnerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(JobRunnerService.name);
  private readonly instanceId = process.pid + '-' + randomUUID().slice(0, 8);
  private readonly enabled: boolean;
  private readonly pollMs: number;
  private timer?: NodeJS.Timeout;
  private ticking = false;

  constructor(
    @InjectRepository(ScheduledJob)
    private readonly jobs: Repository<ScheduledJob>,
    private readonly registry: JobHandlerRegistry,
    config: ConfigService,
  ) {
    this.enabled =
      config.get<string>('nodeEnv') !== 'test' && config.get<string>('scheduler.enabled') !== 'false';
    const poll = Number(config.get<string>('scheduler.pollMs'));
    this.pollMs = Number.isFinite(poll) && poll >= 1000 ? poll : DEFAULT_POLL_MS;
  }

  onModuleInit(): void {
    if (!this.enabled) {
      this.logger.log('Job runner disabled (test environment or SCHEDULER_ENABLED=false).');
      return;
    }
    this.timer = setInterval(() => {
      void this.tick();
    }, this.pollMs);
    this.timer.unref();
    this.logger.log('Job runner started as ' + this.instanceId + ', polling every ' + this.pollMs + 'ms.');
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  // One pass over due work. Returns how many jobs this instance ran. Never
  // throws: a database hiccup must not kill the loop.
  async tick(now: Date = new Date()): Promise<number> {
    if (this.ticking) return 0;
    this.ticking = true;
    try {
      const due = await this.jobs.find({
        where: [
          { status: 'pending', runAt: LessThanOrEqual(now) },
          { status: 'running', lockedUntil: LessThan(now) },
        ],
        order: { runAt: 'ASC' },
        take: BATCH_SIZE,
      });

      let ran = 0;
      for (const job of due) {
        if (await this.claim(job, now)) {
          await this.execute(job);
          ran++;
        }
      }
      return ran;
    } catch (error) {
      this.logger.error('Job runner tick failed: ' + (error instanceof Error ? error.message : String(error)));
      return 0;
    } finally {
      this.ticking = false;
    }
  }

  private async claim(job: ScheduledJob, now: Date): Promise<boolean> {
    const result = await this.jobs
      .createQueryBuilder()
      .update(ScheduledJob)
      .set({
        status: 'running',
        lockedBy: this.instanceId,
        lockedUntil: leaseExpiry(now, LEASE_MS),
        attempts: () => '"attempts" + 1',
      })
      .where('"id" = :id AND "status" = :status AND ("lockedUntil" IS NULL OR "lockedUntil" < :now)', {
        id: job.id,
        status: job.status,
        now,
      })
      .execute();
    return result.affected === 1;
  }

  private async execute(job: ScheduledJob): Promise<void> {
    // claim() incremented the stored counter; mirror it locally.
    const attempt = job.attempts + 1;
    let outcome: RunOutcome;

    try {
      const handler = this.registry.get(job.name);
      if (!handler) {
        outcome = { ok: false, error: 'no handler registered for "' + job.name + '"' };
      } else {
        await withTimeout(
          handler({ payload: job.payload ?? {}, jobId: job.id, attempt }),
          HANDLER_TIMEOUT_MS,
        );
        outcome = { ok: true };
      }
    } catch (error) {
      outcome = { ok: false, error: error instanceof Error ? error.message : String(error) };
    }

    const finishedAt = new Date();
    const plan = planAfterRun(
      { attempts: attempt, maxAttempts: job.maxAttempts, intervalMs: job.intervalMs },
      outcome,
      finishedAt,
    );

    if (!outcome.ok) {
      this.logger.warn('Job "' + job.name + '" (' + job.id + ') failed on attempt ' + attempt + ': ' + outcome.error);
    }

    await this.jobs
      .createQueryBuilder()
      .update(ScheduledJob)
      .set({
        status: plan.status,
        runAt: plan.runAt ?? job.runAt,
        attempts: plan.attempts,
        lastError: plan.lastError,
        lastRunAt: finishedAt,
        lockedUntil: null,
        lockedBy: null,
      })
      .where('"id" = :id AND "lockedBy" = :by', { id: job.id, by: this.instanceId })
      .execute();
  }
}
