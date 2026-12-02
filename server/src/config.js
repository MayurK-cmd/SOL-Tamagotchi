import 'dotenv/config';

// One place for every constant. Keep values plain numbers/strings.
export const config = {
  port: Number(process.env.PORT) || 3001,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  coingecko: {
    baseUrl: process.env.COINGECKO_BASE_URL || 'https://api.coingecko.com/api/v3',
    apiKey: process.env.COINGECKO_API_KEY || '',
    // Demo plan: 100 calls/min. Stay under it.
    maxCallsPerMinute: 60,
    retries: 3
  },
  cache: {
    priceTtlMs: 60 * 1000,
    marketChartTtlMs: 15 * 60 * 1000,
    tokenMetaTtlMs: 24 * 60 * 60 * 1000,
    searchTtlMs: 10 * 60 * 1000
  },
  pet: {
    maxTokens: 3
  }
};
