// ============================================================================
// FILE: /apps/api/src/modules/tenancy/entities/organization.entity.ts
// ============================================================================
// The paying customer: the thing that is on a plan and has members.
// `planKey` is deliberately NOT editable through any endpoint: a customer
// must never be able to give themselves a bigger plan. It is set only by the
// billing system, once that exists.

import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('organizations')
export class Organization {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'text' })
  name: string;

  @Index()
  @Column({ type: 'uuid' })
  ownerUserId: string;

  @Column({ type: 'text', nullable: true })
  planKey: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
