// ============================================================================
// FILE: /apps/api/src/modules/agent-guard/entities/agent-policy.entity.ts
// ============================================================================
// One row per (owner, agent category): how much that category of agent may
// do on its own. No row means suggest-only (see guard-decision.ts).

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

@Entity('agent_policies')
@Index(['ownerUserId', 'category'], { unique: true })
export class AgentPolicy {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerUserId: string;

  @Column({ type: 'text' })
  category: string;

  @Column({ type: 'text', default: 'suggest' }) // suggest | notify | auto
  autonomy: string;

  @Column({ type: 'boolean', default: false })
  trustedForMessages: boolean;

  // Owner-set monthly ceiling. null means no cap, which means no autonomous spending.
  @Column({ type: 'numeric', precision: 14, scale: 2, nullable: true, transformer: numeric })
  spendCapPerPeriod: number | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
