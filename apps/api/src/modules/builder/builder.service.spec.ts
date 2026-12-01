import { BadRequestException, NotFoundException } from '@nestjs/common';
import { fakeRepo } from '../../common/testing/fake-repository';
import { BuilderService } from './builder.service';
import { BuildRequest, BuildRequestStatus } from './entities/build-request.entity';
import { GenesisClientService } from './genesis-client.service';

function makeGenesisStub(overrides: Partial<Record<keyof GenesisClientService, unknown>> = {}) {
  return {
    isConfigured: () => true,
    createApplication: jest.fn().mockResolvedValue({ ok: true, value: { id: 'app_1', name: 'x' } }),
    generateSource: jest
      .fn()
      .mockResolvedValue({ ok: true, value: { jobId: 'job_1', applicationId: 'app_1', status: 'queued' } }),
    getJob: jest.fn(),
    listFiles: jest.fn(),
    ...overrides,
  } as unknown as GenesisClientService;
}

function build(genesis = makeGenesisStub()) {
  const requests = fakeRepo<BuildRequest>();
  const service = new BuilderService(requests.repo, genesis);
  return { service, rows: requests.rows, genesis };
}

describe('BuilderService', () => {
  it('refuses an unknown build kind with nothing recorded', async () => {
    const { service, rows } = build();
    await expect(
      service.requestBuild('owner-a', 'website-but-misspelled', 'a prompt long enough'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(rows).toHaveLength(0);
  });

  it('refuses a too-short prompt with nothing recorded', async () => {
    const { service, rows } = build();
    await expect(service.requestBuild('owner-a', 'agent', 'short')).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(rows).toHaveLength(0);
  });

  it('creates a GENESIS application and submits generation, landing in QUEUED', async () => {
    const { service, genesis } = build();
    const row = await service.requestBuild('owner-a', 'agent', 'an agent that drafts invoices');
    expect(row.status).toBe(BuildRequestStatus.QUEUED);
    expect(row.genesisApplicationId).toBe('app_1');
    expect(row.genesisJobId).toBe('job_1');
    expect(genesis.createApplication as jest.Mock).toHaveBeenCalledTimes(1);
  });

  it('marks the request FAILED with a readable reason when GENESIS is not configured - never silently drops it', async () => {
    const { service, rows } = build(makeGenesisStub({ isConfigured: () => false }));
    const row = await service.requestBuild('owner-a', 'agent', 'an agent that drafts invoices');
    expect(row.status).toBe(BuildRequestStatus.FAILED);
    expect(row.errorMessage).toContain('not yet connected');
    expect(rows).toHaveLength(1);
  });

  it('marks the request FAILED when application creation fails upstream', async () => {
    const genesis = makeGenesisStub({
      createApplication: jest
        .fn()
        .mockResolvedValue({ ok: false, error: { code: 'HTTP_500', message: 'GENESIS is down' } }),
    });
    const { service } = build(genesis);
    const row = await service.requestBuild('owner-a', 'product', 'a digital product for X');
    expect(row.status).toBe(BuildRequestStatus.FAILED);
    expect(row.errorMessage).toBe('GENESIS is down');
  });

  it('refreshStatus maps a GENESIS SUCCEEDED job to SUCCEEDED and attaches the file list', async () => {
    const genesis = makeGenesisStub({
      getJob: jest
        .fn()
        .mockResolvedValue({ ok: true, value: { jobId: 'job_1', applicationId: 'app_1', status: 'SUCCEEDED' } }),
      listFiles: jest.fn().mockResolvedValue({ ok: true, value: [{ id: 'f1', path: 'index.ts' }] }),
    });
    const { service } = build(genesis);
    const row = await service.requestBuild('owner-a', 'agent', 'an agent that drafts invoices');
    const refreshed = await service.refreshStatus('owner-a', row.id);
    expect(refreshed.status).toBe(BuildRequestStatus.SUCCEEDED);
    expect(refreshed.resultFiles).toEqual([{ id: 'f1', path: 'index.ts' }]);
  });

  it('refreshStatus never downgrades a stored status on a transient GENESIS read failure', async () => {
    const genesis = makeGenesisStub({
      getJob: jest.fn().mockResolvedValue({ ok: false, error: { code: 'NETWORK_ERROR', message: 'timeout' } }),
    });
    const { service } = build(genesis);
    const row = await service.requestBuild('owner-a', 'agent', 'an agent that drafts invoices');
    const refreshed = await service.refreshStatus('owner-a', row.id);
    expect(refreshed.status).toBe(BuildRequestStatus.QUEUED);
  });

  it('keeps build requests isolated per owner', async () => {
    const { service } = build();
    await service.requestBuild('owner-a', 'agent', 'an agent that drafts invoices');
    await service.requestBuild('owner-b', 'website', 'a website for a bakery');
    const listA = await service.list('owner-a');
    const listB = await service.list('owner-b');
    expect(listA).toHaveLength(1);
    expect(listB).toHaveLength(1);
    expect(listA[0].ownerUserId).toBe('owner-a');
  });

  it('refreshStatus refuses a foreign owner with a 404, never leaking another owner\'s request', async () => {
    const { service } = build();
    const row = await service.requestBuild('owner-a', 'agent', 'an agent that drafts invoices');
    await expect(service.refreshStatus('owner-b', row.id)).rejects.toBeInstanceOf(NotFoundException);
  });
});
