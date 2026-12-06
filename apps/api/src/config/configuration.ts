// ============================================================================
// FILE: /apps/api/src/config/configuration.ts
// ============================================================================
// Maps flat environment variables onto the namespaced keys the code reads
// (database.url, auth.jwtSecret, ...). Without this, every ConfigService
// lookup of a namespaced key returned undefined.

export default () => ({
  // Unset NODE_ENV is treated as production: no schema sync, strict validation.
  nodeEnv: process.env.NODE_ENV ?? 'production',
  port: Number.parseInt(process.env.PORT ?? '', 10) || 3000,
  clientUrl: process.env.CLIENT_URL ?? 'http://localhost:3001',
  database: {
    url: process.env.DATABASE_URL,
  },
  auth: {
    jwtSecret: process.env.AUTH_JWT_SECRET,
    google: {
      clientId: process.env.AUTH_GOOGLE_CLIENT_ID,
      clientSecret: process.env.AUTH_GOOGLE_CLIENT_SECRET,
      callbackUrl: process.env.AUTH_GOOGLE_CALLBACK_URL,
    },
    facebook: {
      clientId: process.env.AUTH_FACEBOOK_CLIENT_ID,
      clientSecret: process.env.AUTH_FACEBOOK_CLIENT_SECRET,
      callbackUrl: process.env.AUTH_FACEBOOK_CALLBACK_URL,
    },
  },
  // The durable job runner (modules/scheduler). Runs by default; set
  // SCHEDULER_ENABLED=false on instances that should only serve requests
  // while a separate worker instance runs the jobs. Always off when
  // NODE_ENV=test. pollMs is how often the runner looks for due work
  // (minimum 1000, default 15000).
  scheduler: {
    enabled: process.env.SCHEDULER_ENABLED,
    pollMs: process.env.SCHEDULER_POLL_MS,
  },
  // The GENESIS connection (Forge Nova's sibling AI-generation service, a
  // separate repo/backend). Not required to boot: BuilderService checks
  // isConfigured() and fails each build request visibly rather than crash
  // the app when these are unset.
  builder: {
    genesis: {
      baseUrl: process.env.GENESIS_BASE_URL,
      apiKey: process.env.GENESIS_API_KEY,
      projectId: process.env.GENESIS_PROJECT_ID,
    },
    // The owner's own Hugging Face Inference Endpoint, used to let his own
    // model generate product concepts instead of the fixed templates. One
    // model today (endpointUrl + apiToken); when he adds more models this
    // becomes a small named list instead of two flat variables - a quick
    // extension, not a redesign. Also optional: HuggingFaceClientService
    // checks isConfigured() and the caller falls back to the deterministic
    // template engine when it's unset or a call fails.
    huggingface: {
      endpointUrl: process.env.HUGGINGFACE_ENDPOINT_URL,
      apiToken: process.env.HUGGINGFACE_API_TOKEN,
    },
  },
});
