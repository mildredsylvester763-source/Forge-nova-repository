import { MeteredAiService, estimateTokens } from './metered-ai.service';

function build(options: { configured?: boolean; memberships?: any[]; allowed?: boolean } = {}) {
  const ai = {
    isConfigured: () => options.configured ?? true,
    generate: jest.fn().mockResolvedValue({ ok: true, value: 'text' }),
  };
  const metering = {
    consume: jest.fn().mockResolvedValue({ allowed: options.allowed ?? true, reason: 'the allowance is used up' }),
  };
  const memberships = {
    find: jest.fn().mockResolvedValue(options.memberships ?? [{ organizationId: 'o1', role: 'owner' }]),
  };
  const service = new MeteredAiService(ai as any, metering as any, memberships as any);
  return { service, ai, metering };
}

describe('MeteredAiService', () => {
  it('estimates prompt tokens plus the reply limit', () => {
    expect(estimateTokens('a'.repeat(400))).toBe(868);
    expect(estimateTokens('')).toBe(768);
  });

  it('charges the meter, then calls the model', async () => {
    const { service, ai, metering } = build();
    const result = await service.generate('u1', 'abcd', 'concepts');
    expect(result.ok).toBe(true);
    expect(metering.consume).toHaveBeenCalledWith('o1', 'llm_tokens', 769, { source: 'concepts' });
    expect(ai.generate).toHaveBeenCalledTimes(1);
  });

  it('never calls the model when the plan refuses', async () => {
    const { service, ai } = build({ allowed: false });
    const result = await service.generate('u1', 'abcd', 'concepts');
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('PLAN_LIMIT');
    expect(ai.generate).not.toHaveBeenCalled();
  });

  it('never calls the model for someone with no organization', async () => {
    const { service, ai, metering } = build({ memberships: [] });
    const result = await service.generate('u1', 'abcd', 'concepts');
    expect(result.ok).toBe(false);
    expect(metering.consume).not.toHaveBeenCalled();
    expect(ai.generate).not.toHaveBeenCalled();
  });

  it('charges the organization the person owns, not one they only belong to', async () => {
    const { service, metering } = build({
      memberships: [
        { organizationId: 'other', role: 'staff' },
        { organizationId: 'mine', role: 'owner' },
      ],
    });
    await service.generate('u1', 'abcd', 'concepts');
    expect(metering.consume.mock.calls[0][0]).toBe('mine');
  });

  it('records nothing when no model is configured', async () => {
    const { service, metering } = build({ configured: false });
    await service.generate('u1', 'abcd', 'concepts');
    expect(metering.consume).not.toHaveBeenCalled();
  });
});
