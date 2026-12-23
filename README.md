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

The leaderboard and the 24-hour score cache use a Cloudflare KV namespace (`folioworth-kv`) bound to the Pages project as `FOLIOWORTH` via `[[kv_namespaces]]` in `wrangler.toml` (Pages treats `wrangler.toml` with `pages_build_output_dir` as the source of truth and ignores dashboard/API KV bindings). `GET /api/health` reports `kvBound` and tests a KV round-trip.

- Board entries are stored one key per host (`board:entry:v2:<host>`) with compact metadata, so concurrent scores upsert atomically instead of overwriting a shared list.
- `/api/leaderboard?limit=1000&offset=0` returns ranked rows (`worth` desc, `host` asc for ties), `total`, `limit`, `offset`, and serves from a short-lived cached snapshot (`board:snapshot:v2`, refreshed from `list()` every ~8s).
- Featured portfolios (`brittanychiang.com`, `leerob.com`, `rauno.me`, `paco.me`) are scored once during seeding (or migrated from legacy `board:v1`), never re-scraped on every request. Failed (`>= 400`) page statuses are excluded from the board.
- `npm run dev` binds a local persistent KV namespace (`--kv FOLIOWORTH`, stored in `.wrangler/state`). Without any KV binding, scores still work and the board falls back to isolate memory.

Pages Functions live in `functions/`. No environment variables are required.
