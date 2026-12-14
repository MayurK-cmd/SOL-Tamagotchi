import 'dotenv/config';

// One place for every constant. Keep values plain numbers/strings.
export const config = {
  port: Number(process.env.PORT) || 3001,
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET || 'dev-secret-change-me',
  refreshCron: '* * * * *', // snapshot history, every minute
  game: {
    tickMs: 5000,              // game tick: recompute + push pet state
    fetchMarketsMs: 60_000,    // batched /coins/markets for ALL tracked tokens
    fetchOnchainMs: 15_000,    // onchain pools/trades for slotted Solana tokens
    persistNeedsMs: 15_000,    // how often the game loop writes needs to Mongo
    emaAlpha: 0.3,            // smoothing factor
    awayAfterMs: 30 * 60_000,  // "offline" once no activity for 30 min
    awayNeedDrainMult: 0.5,   // needs drain at 0.5x while away
    awayCareRate: 0.25,       // care points accrue at 0.25x while away
    needDrainPerMin: { hunger: 0.5, energy: 0.35, hygiene: 0.2, happiness: 0.3 },
    // Tasks: effect on needs (before taskBoostMultiplier), care points, cooldown.
    tasks: {
      feed:  { effects: { hunger: 40 }, care: 2, cooldownMin: 30 },
      play:  { effects: { happiness: 35, energy: -10 }, care: 2, cooldownMin: 20 },
      clean: { effects: { hygiene: 50 }, care: 1, cooldownMin: 60 },
      rest:  { effects: { energy: 50 }, care: 1, cooldownMin: 60, restMin: 10 },
      hatch: { effects: {}, care: 0, cooldownMin: 0 }
    },
    careLevelWeights: { hunger: 0.3, energy: 0.2, hygiene: 0.2, happiness: 0.3 },
    // Aging by care points (GAME_LOGIC section 3). Egg -> baby is the hatch task.
    careStages: { baby: 0, teen: 30, adult: 100 },
    reviveFeedsNeeded: 3,
    stablecoin: {
      priceBand: 0.02,          // |price - 1| < this
      changeBand: 0.5,          // |24h change| < this (percent)
      range7dBand: 1,           // 7d range < this (percent)
      warnUnderPrice: 1,        // warn when price < $1
      lowVolWarnRange: 5        // warn when 7d range < 5%
    }
  },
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
    nonceTtlMs: 5 * 60 * 1000,
    // Session cookie SameSite. 'lax' for same-origin deploys; set
    // COOKIE_SAMESITE=none when the client is hosted on a different origin
    // than the server (e.g. Vercel frontend + Render backend) so browsers
    // send the cookie on cross-site fetch/WebSocket calls (secure forced).
    cookieSameSite: process.env.COOKIE_SAMESITE || 'lax'
  },
  demo: {
    enabled: process.env.DEMO_MODE === 'true',
    speedMultiplier: 60,                     // game clock 60x faster in demo
    rugCrashChange: -90,                     // forced crash for rug simulation
    riskThresholds: {                        // also used by feature 4
      priceDropPct: 50,
      liquidityDropPct: 60
    },
    tokens: ['bonk', 'raydium', 'jito-governance-token']
  },
  duel: {
    // Anchor program (devnet).
    programId: process.env.DUEL_PROGRAM_ID || 'CM6nwimrXLZdARcuHhRxKTCLBRtx6p62ayWsBoFHrxzY',
    rpcUrl: process.env.SOLANA_RPC_URL || 'https://api.devnet.solana.com',
    // Server authority for settle/cancel (base58 secret key in env, never logged).
    // treasuryWallet receives the 15% fee.
    treasuryWallet: process.env.DUEL_TREASURY_WALLET || '',
    // Bot fallback: if true and queue waits > queueTimeoutMs, matchmake vs LocalBot.
    botFallback: process.env.DUEL_BOT_FALLBACK === 'true',
    // Timing (ms). Env overrides exist so e2e can shorten windows; defaults unchanged.
    pickTimerMs:         Number(process.env.DUEL_PICK_TIMER_MS) || 20_000,
    reconnectWindowMs:   Number(process.env.DUEL_RECONNECT_WINDOW_MS) || 60_000,
    depositTimeoutMs:    Number(process.env.DUEL_DEPOSIT_TIMEOUT_MS) || 10 * 60_000,
    queueTimeoutMs:      Number(process.env.DUEL_QUEUE_TIMEOUT_MS) || 2 * 60_000,
    // Battle constants.
    roundCap:        Number(process.env.DUEL_ROUND_CAP) || 30,
    mendCooldown:     3,
    specialCooldown:  4,
    minDamage:        3,
    critChance:       0.15,
    critMultiplier:   1.5,
    mendBase:        15,
    winnerBps: 8500,
    treasuryBps: 1500
  },
  pet: {
    maxTokens: 3,
    species: ['cat', 'dog', 'turtle', 'fox'],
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
