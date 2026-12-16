// ============================================================================
// FILE: /apps/api/src/modules/metering/entities/usage-event.entity.ts
// ============================================================================
// One row per costly thing that actually happened: whose organization, which
// business (when known), which cost driver, how many units, and which
// feature caused it. Totals are summed from these rows, so there is one
// source of truth for what a customer used.

import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

const numeric = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value == null ? null : Number(value)),
};

@Entity('usage_events')
@Index(['organizationId', 'driver', 'createdAt'])
export class UsageEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  organizationId: string;

  @Column({ type: 'uuid', nullable: true })
  businessId: string | null;

  @Column({ type: 'text' })
  driver: string;

  @Column({ type: 'numeric', precision: 18, scale: 4, transformer: numeric })
  units: number;

  // The part of `units` that went beyond the plan allowance (billed extra).
  @Column({ type: 'numeric', precision: 18, scale: 4, default: 0, transformer: numeric })
  overageUnits: number;

  @Column({ type: 'text' })
  source: string;

  @CreateDateColumn()
  createdAt: Date;
}
