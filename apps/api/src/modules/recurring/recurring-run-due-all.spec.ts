import { RecurringService } from './recurring.service';

// runDueForAllUsers is the scheduled entry point. runDue (the per-user
// engine) is stubbed so these tests pin only what is new here: which users
// get swept, that one user's failure cannot block the rest, and that a
// failure is surfaced rather than swallowed.

function build(dueUserIds: string[]) {
  const profiles = dueUserIds.map((userId, i) => ({ id: 'p' + i, userId }));
  const repo = { find: jest.fn().mockResolvedValue(profiles) };
  const invoices = { create: jest.fn() };
  const service = new RecurringService(repo as any, invoices as any);
  return { service, repo };
}

describe('RecurringService.runDueForAllUsers', () => {
  it('does nothing and reports zero when no profile is due', async () => {
    const { service } = build([]);
    const runDue = jest.spyOn(service, 'runDue');
    await expect(service.runDueForAllUsers()).resolves.toEqual({ users: 0, invoices: 0 });
    expect(runDue).not.toHaveBeenCalled();
  });

  it('runs each user once even when that user has several due profiles', async () => {
    const { service } = build(['u1', 'u1', 'u2']);
    const runDue = jest
      .spyOn(service, 'runDue')
      .mockResolvedValue({ created: [{}, {}], skipped: [], stillDue: [] });
    const result = await service.runDueForAllUsers();
    expect(runDue).toHaveBeenCalledTimes(2);
    expect(runDue).toHaveBeenCalledWith('u1');
    expect(runDue).toHaveBeenCalledWith('u2');
    expect(result).toEqual({ users: 2, invoices: 4 });
  });

  it('keeps going after one user fails, then throws naming the failed user', async () => {
    const { service } = build(['u1', 'u2', 'u3']);
    const runDue = jest
      .spyOn(service, 'runDue')
      .mockImplementation(async (userId: string) => {
        if (userId === 'u2') throw new Error('bad template');
        return { created: [{}], skipped: [], stillDue: [] };
      });
    await expect(service.runDueForAllUsers()).rejects.toThrow('failed for 1 user(s): u2');
    // u3 was still processed after u2 failed.
    expect(runDue).toHaveBeenCalledTimes(3);
    expect(runDue).toHaveBeenCalledWith('u3');
  });

  it('asks the database only for active profiles that are due, capped at the sweep limit', async () => {
    const { service, repo } = build([]);
    await service.runDueForAllUsers();
    const options = repo.find.mock.calls[0][0];
    expect(options.where.active).toBe(true);
    expect(options.where.nextRunAt).toBeDefined();
    expect(options.take).toBe(1000);
  });
});
