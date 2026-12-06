import { JobHandlerRegistry } from './job-handler.registry';

describe('JobHandlerRegistry', () => {
  it('returns a registered handler by name', () => {
    const registry = new JobHandlerRegistry();
    const handler = async () => undefined;
    registry.register('a.job', handler);
    expect(registry.get('a.job')).toBe(handler);
  });

  it('returns undefined for an unknown name', () => {
    expect(new JobHandlerRegistry().get('nope')).toBeUndefined();
  });

  it('refuses to register the same name twice, loudly', () => {
    const registry = new JobHandlerRegistry();
    registry.register('a.job', async () => undefined);
    expect(() => registry.register('a.job', async () => undefined)).toThrow('already registered');
  });

  it('refuses an empty or blank name', () => {
    const registry = new JobHandlerRegistry();
    expect(() => registry.register('', async () => undefined)).toThrow('non-empty');
    expect(() => registry.register('   ', async () => undefined)).toThrow('non-empty');
  });

  it('lists registered names sorted', () => {
    const registry = new JobHandlerRegistry();
    registry.register('b.job', async () => undefined);
    registry.register('a.job', async () => undefined);
    expect(registry.names()).toEqual(['a.job', 'b.job']);
  });
});
