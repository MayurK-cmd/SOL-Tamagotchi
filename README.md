<p align="center">
  <img src="docs/banner.svg" alt="CryptoTama: a little world that lives with the market" width="100%" />
</p>

# 🐣 [**CryptoTama**](http://localhost:5173/)

A Tamagotchi that lives on Solana and eats real crypto tokens. Feed it up to 3 tokens from CoinGecko. Their price, volume and liquidity decide if your pet is happy, sick, grows, or dies. Built for the Superteam Earn "Long Tail" hackathon (Consumer track).

## How it works

1. Connect your Solana wallet and sign a message to log in (no password, no seed phrase).
2. Hatch a pet. Pick a species.
3. Search CoinGecko and pick up to 3 tokens as food.
4. Every minute the server pulls fresh market data, saves a snapshot, and updates your pet:
   - **Mood** - average 24h price change of its basket (up = happy, down = sad, health &lt; 40 = sick)
   - **Health** - falls when volume or pool liquidity drains over the last 6 hours
   - **XP / stage** - grows on positive refreshes (capped per day): Egg → Baby → Teen → Adult
   - **Death** - a token drops 80% in 24h, or its liquidity drains 90%
5. (Coming) 24h battles, leaderboard, share cards, on-chain battle memo.

## How CoinGecko API is used

All calls go through one server module (`server/src/services/coingecko.js`) with caching, a rate limiter and 429 backoff: `/search` for the token picker, `/coins/markets` for price/change/volume, and the `/onchain/networks/solana/...` endpoints for real pool liquidity. The API key never reaches the browser. "Data provided by CoinGecko" is shown wherever its data appears.

## How Solana is used

Wallet sign-in is verified on the server with tweetnacl (ed25519). Sessions are JWT httpOnly cookies. Battle results will be written on-chain as Memo transactions.

## Run it

```
# server
cd server
npm install
npm run dev        # http://localhost:3001

# client (new terminal)
cd client
npm install
npm run dev         # http://localhost:5173
```

Copy `server/.env.example` to `server/.env` and fill in your values. Without `MONGODB_URI` the server runs a throwaway in-memory MongoDB; without `COINGECKO_API_KEY` onchain liquidity checks are skipped.

## Env vars


| Name                 | What it is                                              |
| -------------------- | ------------------------------------------------------- |
| `MONGODB_URI`        | MongoDB Atlas connection string                         |
| `COINGECKO_API_KEY`  | CoinGecko Demo or Pro key (server only)                 |
| `COINGECKO_BASE_URL` | `https://api.coingecko.com/api/v3` (or pro-api variant) |
| `JWT_SECRET`         | random string for sessions                              |
| `CLIENT_ORIGIN`      | frontend URL for CORS                                   |
| `SOLANA_RPC_URL`     | devnet/mainnet RPC                                      |


## Tests

```
cd server && npm test    # 22+ unit tests: pet engine, auth signatures, CoinGecko wrapper
```

## Credits

- Music: ["Flowerbed Fields [Loop]"](https://opengameart.org/content/flowerbed-fields-loop) by Zane Little, licensed CC0 (public domain). Plays in a loop; a speaker button in the header turns it on or off.
- Market data by [CoinGecko](https://www.coingecko.com).
