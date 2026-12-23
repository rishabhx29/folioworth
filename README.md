# FolioWorth

Paste a portfolio URL and get a playful price, awards, and a place on the board.

Live: [https://folioworth.pages.dev](https://folioworth.pages.dev)

## Local

```bash
npm install
npm run dev
```

## Cloudflare Pages

- Project name: `folioworth`
- Production branch: `main`
- Framework preset: None
- Build command: `exit 0`
- Build output directory: `public`
- Root directory: `/`

## KV

Create a KV namespace and bind it to the Pages project as `FOLIOWORTH`. That stores the 24-hour score cache and the leaderboard. Without the binding, scores still work and the board stays in memory for that isolate.

Pages Functions live in `functions/`. No environment variables are required.
