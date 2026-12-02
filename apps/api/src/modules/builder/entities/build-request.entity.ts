// ============================================================================
// FILE: /apps/api/src/modules/builder/entities/build-request.entity.ts
// ============================================================================
// One row per "build me X" request Forge Nova hands to GENESIS. This is
// Forge Nova's own record, independent of GENESIS's internal state - even
// if GENESIS is unreachable or its row is later deleted, the owner can
// still see what they asked for and what happened to it.

import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

export enum BuildRequestKind {
  AGENT = 'agent',
  PRODUCT = 'product',
  WEBSITE = 'website',
}

export enum BuildRequestStatus {
  SUBMITTING = 'submitting',
  QUEUED = 'queued',
  IN_PROGRESS = 'in_progress',
  SUCCEEDED = 'succeeded',
  FAILED = 'failed',
}

@Entity('build_requests')
@Index(['ownerUserId'])
export class BuildRequest {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  ownerUserId: string;

  @Column({ type: 'text' }) // agent | product | website
  kind: string;

  // Owner-editable display name, separate from the auto-generated GENESIS
  // application name. Starts as a readable placeholder ("New agent build")
  // so there's always something to show before the owner renames it once
  // they know what the finished thing actually is.
  @Column({ type: 'text' })
  title: string;

  @Column({ type: 'text' })
  prompt: string;

  @Column({ type: 'text', nullable: true })
  genesisApplicationId: string | null;

  @Column({ type: 'text', nullable: true })
  genesisJobId: string | null;

  @Column({ type: 'text', default: BuildRequestStatus.SUBMITTING })
  status: string;

  @Column({ type: 'text', nullable: true })
  errorMessage: string | null;

  @Column({ type: 'jsonb', nullable: true })
  resultFiles: unknown | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
