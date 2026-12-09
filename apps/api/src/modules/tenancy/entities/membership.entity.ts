// ============================================================================
// FILE: /apps/api/src/modules/tenancy/entities/membership.entity.ts
// ============================================================================
// One person's role in one organization. A person has at most one
// membership per organization.

import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity('memberships')
@Index(['organizationId', 'userId'], { unique: true })
export class Membership {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  organizationId: string;

  @Index()
  @Column({ type: 'uuid' })
  userId: string;

  @Column({ type: 'text' }) // owner | admin | staff | accountant | viewer
  role: string;

  @CreateDateColumn()
  createdAt: Date;
}
