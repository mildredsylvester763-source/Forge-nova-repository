import { ConfigService } from '@nestjs/config';
import { GenesisClientService } from './genesis-client.service';

function makeConfig(overrides: Record<string, string | undefined> = {}): ConfigService {
  const values: Record<string, string | undefined> = {
    'builder.genesis.baseUrl': 'https://genesis.internal',
    'builder.genesis.apiKey': 'gn_live_test',
    'builder.genesis.projectId': 'proj_1',
    ...overrides,
  };
  return { get: (key: string) => values[key] } as unknown as ConfigService;
}

describe('GenesisClientService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('reports NOT_CONFIGURED and makes zero network calls when any required setting is missing', async () => {
    const client = new GenesisClientService(makeConfig({ 'builder.genesis.apiKey': undefined }));
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await client.createApplication('x');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NOT_CONFIGURED');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sends the API key as a bearer token and the project id in the path on create', async () => {
    const client = new GenesisClientService(makeConfig());
    const fetchSpy = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ id: 'app_1', name: 'x' }),
    });
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await client.createApplication('x');

    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual({ id: 'app_1', name: 'x' });
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://genesis.internal/genapi/projects/proj_1/applications');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer gn_live_test');
  });

  it('maps a non-2xx response to an HTTP_<status> error carrying the upstream message, without throwing', async () => {
    const client = new GenesisClientService(makeConfig());
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      text: async () => JSON.stringify({ message: 'scope missing' }),
    }) as unknown as typeof fetch;

    const result = await client.generateSource('app_1', 'build me a thing', 'idem-1');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('HTTP_403');
      expect(result.error.message).toBe('scope missing');
    }
  });

  it('maps a thrown network error to NETWORK_ERROR instead of letting it propagate', async () => {
    const client = new GenesisClientService(makeConfig());
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNREFUSED')) as unknown as typeof fetch;

    const result = await client.getJob('app_1', 'job_1');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('NETWORK_ERROR');
      expect(result.error.message).toBe('ECONNREFUSED');
    }
  });

  it('falls back to a generic HTTP message when the error body has no message field', async () => {
    const client = new GenesisClientService(makeConfig());
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => '',
    }) as unknown as typeof fetch;

    const result = await client.listFiles('app_1');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toBe('GENESIS returned HTTP 500');
  });
});
