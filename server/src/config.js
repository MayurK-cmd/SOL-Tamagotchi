import 'dotenv/config';

// One place for every constant. Keep values plain numbers/strings.
export const config = {
  port: Number(process.env.PORT) || 3001,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  refreshCron: '* * * * *', // every minute
  coingecko: {
    baseUrl: process.env.COINGECKO_BASE_URL || 'https://api.coingecko.com/api/v3',
    apiKey: process.env.COINGECKO_API_KEY || '',
    maxCallsPerMinute: 200,
    retries: 3
  },
  cache: {
    priceTtlMs: 30 * 1000,
    marketChartTtlMs: 15 * 60 * 1000,
    tokenMetaTtlMs: 24 * 60 * 60 * 1000,
    searchTtlMs: 10 * 60 * 1000
  },
  auth: {
    nonceTtlMs: 5 * 60 * 1000
  },
  pet: {
    maxTokens: 3,
    species: ['blob', 'cat', 'frog', 'ghost'],
    // Stage thresholds in XP.
    stages: [
      { name: 'egg', min: 0 },
      { name: 'baby', min: 100 },
      { name: 'teen', min: 400 },
      { name: 'adult', min: 1000 }
    ],
    // Mood from weighted 24h basket change (percent).
    mood: { happyAbove: 2, sadBelow: -2 },
    // Health 0-100. Falls when volume or liquidity drops.
    health: { sickBelow: 40 },
    // XP: grows through a good day, capped per day. Shrinks a little on a bad one.
    xp: { perRefresh: 2, capPerDay: 20, badDayLoss: 1 },
    // Death triggers.
    death: { change24h: -80, liquidityDrop: -90 }
  }
};
