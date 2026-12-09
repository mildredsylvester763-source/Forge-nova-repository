// ============================================================================
// FILE: /apps/api/src/modules/plans/entities/plan.entity.ts
// ============================================================================
// One plan, entered by the owner (never by Claude, never by customers).
// seats null means no seat limit. `active` only controls whether the plan can
// be assigned to NEW customers; existing customers keep resolving it.

import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('plans')
export class Plan {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index({ unique: true })
  @Column({ type: 'text' })
  key: string;

  @Column({ type: 'text' })
  name: string;

  @Column({ type: 'integer', nullable: true })
  seats: number | null;

  @Column({ type: 'integer', default: 0 })
  sortOrder: number;

  @Column({ type: 'boolean', default: true })
  active: boolean;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
