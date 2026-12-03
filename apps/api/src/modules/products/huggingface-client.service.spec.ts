import { ConfigService } from '@nestjs/config';
import { HuggingFaceClientService } from './huggingface-client.service';

function makeConfig(overrides: Record<string, string | undefined> = {}): ConfigService {
  const values: Record<string, string | undefined> = {
    'builder.huggingface.endpointUrl': 'https://my-endpoint.hf.space/generate',
    'builder.huggingface.apiToken': 'hf_test_token',
    ...overrides,
  };
  return { get: (key: string) => values[key] } as unknown as ConfigService;
}

describe('HuggingFaceClientService', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  it('reports NOT_CONFIGURED and makes zero network calls when either setting is missing', async () => {
    const client = new HuggingFaceClientService(makeConfig({ 'builder.huggingface.apiToken': undefined }));
    const fetchSpy = jest.fn();
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await client.generate('hello');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NOT_CONFIGURED');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('sends the token as a bearer header to the configured endpoint', async () => {
    const client = new HuggingFaceClientService(makeConfig());
    const fetchSpy = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify([{ generated_text: 'ok' }]),
    });
    global.fetch = fetchSpy as unknown as typeof fetch;

    const result = await client.generate('describe a product');

    expect(result.ok).toBe(true);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://my-endpoint.hf.space/generate');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer hf_test_token');
    expect(JSON.parse(init.body as string).inputs).toBe('describe a product');
  });

  it('maps a non-2xx response to an HTTP_<status> error without throwing', async () => {
    const client = new HuggingFaceClientService(makeConfig());
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 503,
      text: async () => JSON.stringify({ error: 'model is loading' }),
    }) as unknown as typeof fetch;

    const result = await client.generate('x');

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe('HTTP_503');
      expect(result.error.message).toBe('model is loading');
    }
  });

  it('maps a thrown network error to NETWORK_ERROR instead of letting it propagate', async () => {
    const client = new HuggingFaceClientService(makeConfig());
    global.fetch = jest.fn().mockRejectedValue(new Error('ECONNRESET')) as unknown as typeof fetch;

    const result = await client.generate('x');

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.code).toBe('NETWORK_ERROR');
  });
});
