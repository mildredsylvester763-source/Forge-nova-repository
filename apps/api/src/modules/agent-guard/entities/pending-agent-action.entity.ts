// ============================================================================
// FILE: /apps/api/src/modules/agent-guard/entities/pending-agent-action.entity.ts
// ============================================================================
// The audit trail of every action an agent asked to take: what it was, what
// the guard decided and why, and what the owner did about it. Rows the guard
// let through are recorded here too (status 'executed'), so the owner can
// always see what their agents did without asking, and so spending can be
// totalled from one place.

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

const numeric = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value == null ? null : Number(value)),
};

@Entity('pending_agent_actions')
@Index(['ownerUserId', 'status'])
export class PendingAgentAction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerUserId: string;

  @Column({ type: 'text' })
  category: string;

  @Column({ type: 'text' }) // message | spend | irreversible | other
  kind: string;

  @Column({ type: 'text' })
  summary: string;

  @Column({ type: 'jsonb', nullable: true })
  payload: Record<string, any> | null;

  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true, transformer: numeric })
  amount: number | null;

  // pending | approved | rejected | expired | executed
  @Column({ type: 'text', default: 'pending' })
  status: string;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  reasons: string[];

  @Column({ type: 'timestamptz', nullable: true })
  expiresAt: Date | null;

  @Column({ type: 'timestamptz', nullable: true })
  decidedAt: Date | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
