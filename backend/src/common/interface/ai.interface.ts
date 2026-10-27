export const DATA_RETENTION_DAYS = {
  REVOKED_REFRESH_TOKEN: 7,
  SENT_EMAIL: 30,
  AI_USAGE: 90,
} as const;

export const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export const GEMINI_LLM_CONSTANTS = {
  BASE_URL: 'https://generativelanguage.googleapis.com/v1beta/models',
  MAX_TRANSIENT_RETRIES: 1,
} as const;

export const AI_LATENCY_BENCHMARK_CONSTANTS = {
  NOTES: [
    'After sign out, the login page redirects back to the dashboard instead of staying on login.',
    'Saving profile settings shows success but refresh restores the old display name.',
    'The project board scroll jumps to the top when changing a card priority.',
    'On mobile, the issue title field is hidden behind the keyboard while editing.',
    'Search results omit issues whose title contains accented characters.',
  ],
  SAMPLE_PROJECT: 'Sample project',
  DEFAULT_REQUEST_PAUSE_MS: 4500,
  RUNS_PER_NOTE: 5,
} as const;
