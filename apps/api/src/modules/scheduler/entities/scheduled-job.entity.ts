// ============================================================================
// FILE: /apps/api/src/modules/scheduler/entities/scheduled-job.entity.ts
// ============================================================================
// One row per unit of scheduled work. `name` is the handler key the runner
// looks up. `dedupeKey` is unique when set, which is how a module declares
// a system job ("recurring.run-due") exactly once no matter how many
// instances boot. The lease columns (lockedBy / lockedUntil) are how
// several running instances share one queue safely: a job can only be
// claimed while it is unlocked or its previous lease has expired.

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('scheduled_jobs')
@Index(['status', 'runAt'])
export class ScheduledJob {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Index({ unique: true })
  @Column({ type: 'text', nullable: true })
  dedupeKey: string | null;

  @Column({ type: 'jsonb', default: () => "'{}'" })
  payload: Record<string, any>;

  @Column({ type: 'timestamptz' })
  runAt: Date;

  @Column({ type: 'integer', nullable: true })
  intervalMs: number | null;

  @Column({ type: 'text', default: 'pending' }) // pending | running | done | failed
  status: string;

  @Column({ type: 'integer', default: 0 })
  attempts: number;

  @Column({ type: 'integer', default: 5 })
  maxAttempts: number;

  @Column({ type: 'timestamptz', nullable: true })
  lockedUntil: Date | null;

  @Column({ type: 'text', nullable: true })
  lockedBy: string | null;

  @Column({ type: 'text', nullable: true })
  lastError: string | null;

  @Column({ type: 'timestamptz', nullable: true })
  lastRunAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
