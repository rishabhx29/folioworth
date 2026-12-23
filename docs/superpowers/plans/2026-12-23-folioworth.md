# FolioWorth rebuild Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild FolioWorth into a deterministic portfolio appraisal app with a catalog card, awards, leaderboard, battle, and share flow.

**Architecture:** Keep Cloudflare Pages. Move scoring into pure `functions/lib` modules, expose score/leaderboard/battle through Pages Functions, and store cache plus board rows in KV. The UI stays a single static page that renders the catalog card and board from those APIs.

**Tech Stack:** Cloudflare Pages, Pages Functions, KV, vanilla HTML/CSS/JS, Node test runner.

**Spec:** `docs/superpowers/specs/2026-12-23-folioworth-design.md`

## Global Constraints

- Live host stays `folioworth.pages.dev`.
- Same normalized URL returns the same worth for 24 hours.
- Response time is never a scoring input.
- Formula on the page matches `functions/lib/price.js`.
- No login, no WebGL, no GitWorth copper/orange clone.
- `prefers-reduced-motion: reduce` disables stamp and count-up.
- Palette and type come from the spec: paper `#F2F3EF`, ink `#161616`, stamp `#C4332A`, Instrument Serif + Schibsted Grotesk.

## Review Focus

- A URL with `www`, query, hash, or trailing slash must collapse to one cache key and one worth.
- A private or localhost URL must fail with a clear error and never be fetched.
- A non-HTML URL must fail without writing a leaderboard row.
- A refresh of an unchanged portfolio must not change worth, awards, or rank.
- A missing KV binding must still return a score, and the board must show a readable empty or error state.

---

### Task 1: Deterministic scoring library

**Files:**
- Create: `functions/lib/normalize.js`
- Create: `functions/lib/inspect.js`
- Create: `functions/lib/price.js`
- Create: `functions/lib/awards.js`
- Create: `tests/price.test.js`
- Create: `tests/fixtures/thin.html`
- Create: `tests/fixtures/studio.html`

**Interfaces:**
- Consumes: raw URL string, HTML string, `{ status, finalUrl }`
- Produces: `normalizeUrl(raw) -> URL`, `inspectHtml(html, finalUrl) -> metrics`, `pricePage(metrics, { status, https, host }) -> { worth, tier, breakdown }`, `awardsFor(metrics, host) -> string[]`

- [ ] **Step 1: Write the failing tests**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrl } from "../functions/lib/normalize.js";
import { inspectHtml } from "../functions/lib/inspect.js";
import { pricePage } from "../functions/lib/price.js";
import { readFileSync } from "node:fs";

test("normalize strips www, query, hash, and trailing slash", () => {
  assert.equal(normalizeUrl("https://www.Example.com/work/?x=1#top").toString(), "https://example.com/work");
});

test("same HTML prices the same twice", () => {
  const html = readFileSync("tests/fixtures/studio.html", "utf8");
  const metrics = inspectHtml(html, new URL("https://studio.example"));
  const a = pricePage(metrics, { status: 200, https: true, host: "studio.example" });
  const b = pricePage(metrics, { status: 200, https: true, host: "studio.example" });
  assert.deepEqual(a, b);
});

test("thin fixture stays Sketch", () => {
  const html = readFileSync("tests/fixtures/thin.html", "utf8");
  const metrics = inspectHtml(html, new URL("https://example.com"));
  const result = pricePage(metrics, { status: 200, https: true, host: "example.com" });
  assert.equal(result.tier, "Sketch");
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `node --test tests/price.test.js`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement the four lib modules from the spec tables**

`pricePage` must not accept or read elapsed time. Use the spec line items, multipliers, rounding, and tiers exactly.

- [ ] **Step 4: Run tests to verify they pass**

Run: `node --test tests/price.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add functions/lib tests
git commit -m "Add deterministic FolioWorth scoring library"
```

### Task 2: Score API, cache, and blocked hosts

**Files:**
- Modify: `functions/api/score.js`
- Create: `functions/lib/fetchPage.js`
- Create: `tests/normalize-block.test.js`
- Modify: `wrangler.toml`

**Interfaces:**
- Consumes: `normalizeUrl`, `inspectHtml`, `pricePage`, `awardsFor`
- Produces: `GET /api/score?url=` returning `{ url, host, worth, tier, awards, breakdown, compare, rank }`

- [ ] **Step 1: Write the failing tests**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrl } from "../functions/lib/normalize.js";

test("localhost is rejected", () => {
  assert.throws(() => normalizeUrl("http://127.0.0.1"), /cannot be scored/);
});
```

- [ ] **Step 2: Run test to verify it fails or the current blocker is incomplete**

Run: `node --test tests/normalize-block.test.js`
Expected: FAIL until `normalizeUrl` throws the spec error.

- [ ] **Step 3: Rewrite `functions/api/score.js` to use the lib modules**

Remove elapsed-time scoring. Cache by normalized URL for 24 hours when KV is bound. If KV is missing, still return a fresh deterministic score.

- [ ] **Step 4: Run unit tests and a local Pages request**

Run: `node --test tests/*.test.js`
Expected: PASS

Run: `npx wrangler pages dev public --compatibility-date=2026-12-23`
Then request `/api/score?url=https://example.com` twice.
Expected: identical `worth`, `tier`, and `awards`.

- [ ] **Step 5: Commit**

```bash
git add functions wrangler.toml tests
git commit -m "Serve deterministic FolioWorth scores from the Pages API"
```

### Task 3: Leaderboard and battle APIs

**Files:**
- Create: `functions/api/leaderboard.js`
- Create: `functions/api/battle.js`
- Create: `functions/lib/board.js`
- Create: `tests/board.test.js`

**Interfaces:**
- Consumes: score result objects
- Produces: `rankBoard(rows) -> rows with rank`, `GET /api/leaderboard`, `GET /api/battle?a=&b=`

- [ ] **Step 1: Write the failing test**

```js
import test from "node:test";
import assert from "node:assert/strict";
import { rankBoard } from "../functions/lib/board.js";

test("ties break by host ascending", () => {
  const ranked = rankBoard([
    { host: "b.com", worth: 1000 },
    { host: "a.com", worth: 1000 },
  ]);
  assert.equal(ranked[0].host, "a.com");
  assert.equal(ranked[0].rank, 1);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `node --test tests/board.test.js`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement board ranking, leaderboard GET, and battle GET**

Battle uses the same scorer. Higher worth wins. Equal worth is a draw.

- [ ] **Step 4: Run tests**

Run: `node --test tests/board.test.js`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add functions tests
git commit -m "Add FolioWorth leaderboard and battle APIs"
```

### Task 4: Catalog UI, card, awards, motion

**Files:**
- Modify: `public/index.html`
- Modify: `public/styles.css`
- Modify: `public/app.js`
- Create: `public/card.js`

**Interfaces:**
- Consumes: `/api/score`, `/api/leaderboard`, `/api/battle`
- Produces: rendered catalog card, awards, board, battle, share actions

- [ ] **Step 1: Rebuild the page to the spec layout**

Hero, result catalog card, awards row, breakdown, share/battle, podium leaderboard, published formula.

- [ ] **Step 2: Add the stamp reveal and reduced-motion fallback**

- [ ] **Step 3: Verify locally at desktop and 390px width**

Expected: lookup works, card shows worth/tier/awards/rank, board lists scored hosts.

- [ ] **Step 4: Commit**

```bash
git add public
git commit -m "Rebuild FolioWorth as a catalog appraisal page"
```

### Task 5: KV binding, deploy, live check

**Files:**
- Modify: `wrangler.toml`
- Modify: `README.md`

**Interfaces:**
- Consumes: Cloudflare Pages project `folioworth`
- Produces: live site with working score, board, and battle

- [ ] **Step 1: Create KV namespace `FOLIOWORTH` and bind it in `wrangler.toml`**

If the dashboard binding is not available in this session, document the exact binding name `FOLIOWORTH` and keep the no-KV fallback working.

- [ ] **Step 2: Push `main` and confirm Pages redeploys**

- [ ] **Step 3: Check live URLs**

Open `https://folioworth.pages.dev`
Score the same portfolio twice.
Expected: same worth, awards, and rank.

- [ ] **Step 4: Commit**

```bash
git add wrangler.toml README.md
git commit -m "Bind FolioWorth KV and document the live Pages deploy"
```
