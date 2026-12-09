// ============================================================================
// FILE: /apps/api/src/modules/tenancy/entities/business.entity.ts
// ============================================================================
// One business inside an organization. Its profile (type, industry, country,
// currency) is what the adaptable OS reads to decide which capabilities and
// industry packs fit (see docs/ADAPTABLE-OS.md).

import { Column, CreateDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

@Entity('businesses')
export class Business {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  organizationId: string;

  @Column({ type: 'text' })
  name: string;

  // Any mix of: physical, digital, service.
  @Column({ type: 'jsonb', default: () => "'[]'" })
  businessTypes: string[];

  @Column({ type: 'text', nullable: true })
  industry: string | null;

  @Column({ type: 'text', nullable: true }) // ISO 3166-1 alpha-2, e.g. NG
  country: string | null;

  @Column({ type: 'text', nullable: true }) // ISO 4217, e.g. NGN
  currency: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
