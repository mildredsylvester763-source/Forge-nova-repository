import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

const numeric = {
  to: (value: number | null | undefined) => value,
  from: (value: string | null) => (value == null ? null : Number(value)),
};

// One allowance for one cost driver on one plan. allowance null = unlimited,
// 0 = none. A driver with no row is blocked.
@Entity('plan_quotas')
@Index(['planKey', 'driver'], { unique: true })
export class PlanQuota {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  planKey: string;

  @Column({ type: 'text' })
  driver: string;

  @Column({ type: 'numeric', precision: 18, scale: 4, nullable: true, transformer: numeric })
  allowance: number | null;

  @Column({ type: 'text' }) // hard-stop | ask-upgrade | allow-overage
  onLimit: string;

  @Column({ type: 'integer', nullable: true })
  warnAtPercent: number | null;
}
