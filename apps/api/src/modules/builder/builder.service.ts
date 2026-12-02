// ============================================================================
// FILE: /apps/api/src/modules/builder/builder.service.ts
// ============================================================================
// Orchestrates a "build me X" request against GENESIS: creates the GENESIS
// application, submits the generation job, and keeps Forge Nova's own
// record of what happened - independent of GENESIS's internal state, and
// readable by the owner even if a later GENESIS call fails. Nothing here
// ever throws past a validation error: a GENESIS-side failure lands the
// request in FAILED with a readable reason, never a silent drop and never
// an unhandled rejection.

import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { BuildRequest, BuildRequestStatus } from './entities/build-request.entity';
import { GenesisClientService } from './genesis-client.service';

const ALLOWED_KINDS = new Set(['agent', 'product', 'website']);
const MIN_PROMPT_LENGTH = 10;
const MAX_TITLE_LENGTH = 120;

const DEFAULT_TITLES: Record<string, string> = {
  agent: 'New agent build',
  product: 'New product build',
  website: 'New website build',
};

@Injectable()
export class BuilderService {
  constructor(
    @InjectRepository(BuildRequest)
    private readonly buildRequests: Repository<BuildRequest>,
    private readonly genesis: GenesisClientService,
  ) {}

  async requestBuild(ownerUserId: string, kind: string, prompt: string): Promise<BuildRequest> {
    if (!ALLOWED_KINDS.has(kind)) {
      throw new BadRequestException(
        `Unknown build kind "${kind}". Allowed: ${[...ALLOWED_KINDS].join(', ')}.`,
      );
    }
    const trimmedPrompt = (prompt || '').trim();
    if (trimmedPrompt.length < MIN_PROMPT_LENGTH) {
      throw new BadRequestException(
        `Describe what to build in at least ${MIN_PROMPT_LENGTH} characters.`,
      );
    }

    let row = this.buildRequests.create({
      ownerUserId,
      kind,
      title: DEFAULT_TITLES[kind],
      prompt: trimmedPrompt,
      status: BuildRequestStatus.SUBMITTING,
    });
    row = await this.buildRequests.save(row);

    if (!this.genesis.isConfigured()) {
      row.status = BuildRequestStatus.FAILED;
      row.errorMessage =
        'The builder service is not yet connected (GENESIS credentials not configured).';
      return this.buildRequests.save(row);
    }

    const appResult = await this.genesis.createApplication(`forge-nova-${kind}-${row.id}`);
    if (!appResult.ok) {
      row.status = BuildRequestStatus.FAILED;
      row.errorMessage = appResult.error.message;
      return this.buildRequests.save(row);
    }
    row.genesisApplicationId = appResult.value.id;

    // The build request's own id is a stable, natural idempotency key: a
    // retried call with the same row converges on the same GENESIS job
    // instead of spawning a duplicate generation.
    const genResult = await this.genesis.generateSource(
      appResult.value.id,
      row.prompt,
      row.id,
    );
    if (!genResult.ok) {
      row.status = BuildRequestStatus.FAILED;
      row.errorMessage = genResult.error.message;
      return this.buildRequests.save(row);
    }

    row.genesisJobId = genResult.value.jobId;
    row.status = BuildRequestStatus.QUEUED;
    return this.buildRequests.save(row);
  }

  async refreshStatus(ownerUserId: string, id: string): Promise<BuildRequest> {
    const row = await this.getOwned(ownerUserId, id);
    if (row.status === BuildRequestStatus.SUCCEEDED || row.status === BuildRequestStatus.FAILED) {
      return row;
    }
    if (!row.genesisApplicationId || !row.genesisJobId) {
      return row;
    }

    const jobResult = await this.genesis.getJob(row.genesisApplicationId, row.genesisJobId);
    if (!jobResult.ok) {
      // A transient read failure never overwrites a real status with a guess.
      return row;
    }

    row.status = this.mapGenesisStatus(jobResult.value.status);
    if (row.status === BuildRequestStatus.SUCCEEDED) {
      const filesResult = await this.genesis.listFiles(row.genesisApplicationId);
      if (filesResult.ok) row.resultFiles = filesResult.value;
    }
    return this.buildRequests.save(row);
  }

  async rename(ownerUserId: string, id: string, title: string): Promise<BuildRequest> {
    const trimmed = (title || '').trim();
    if (!trimmed) {
      throw new BadRequestException('A title cannot be empty.');
    }
    if (trimmed.length > MAX_TITLE_LENGTH) {
      throw new BadRequestException(`A title can be at most ${MAX_TITLE_LENGTH} characters.`);
    }
    const row = await this.getOwned(ownerUserId, id);
    row.title = trimmed;
    return this.buildRequests.save(row);
  }

  async list(ownerUserId: string): Promise<BuildRequest[]> {
    return this.buildRequests.find({ where: { ownerUserId }, order: { createdAt: 'DESC' } });
  }

  private async getOwned(ownerUserId: string, id: string): Promise<BuildRequest> {
    const row = await this.buildRequests.findOne({ where: { id, ownerUserId } });
    if (!row) throw new NotFoundException(`Build request ${id} not found`);
    return row;
  }

  // GENESIS's job-status vocabulary is its own; this is the one place that
  // translates it into Forge Nova's four-state build lifecycle. An unknown
  // status is treated as still in progress rather than guessed at either way.
  private mapGenesisStatus(genesisStatus: string): string {
    const normalized = genesisStatus.toUpperCase();
    if (normalized === 'SUCCEEDED' || normalized === 'COMPLETED') return BuildRequestStatus.SUCCEEDED;
    if (normalized === 'FAILED' || normalized === 'CANCELLED') return BuildRequestStatus.FAILED;
    if (normalized === 'RUNNING' || normalized === 'IN_PROGRESS') return BuildRequestStatus.IN_PROGRESS;
    return BuildRequestStatus.QUEUED;
  }
}
