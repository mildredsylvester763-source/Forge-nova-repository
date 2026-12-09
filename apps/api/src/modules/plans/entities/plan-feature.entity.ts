import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

// A feature key switched ON for a plan. Absence means off.
@Entity('plan_features')
@Index(['planKey', 'featureKey'], { unique: true })
export class PlanFeature {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  planKey: string;

  @Column({ type: 'text' })
  featureKey: string;
}
