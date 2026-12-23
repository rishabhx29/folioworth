# FolioWorth design spec

Date: 2026-12-23
Live site: https://folioworth.pages.dev
Repo: https://github.com/rishabhx29/folioworth

## Intent

FolioWorth is a Pages app that prices a personal portfolio URL, then gives the visitor a shareable card, awards, a rank, and a leaderboard. The current live page is a thin lookup form. The rebuild keeps the GitWorth loop and replaces the placeholder UI and the unstable scoring.

GitWorth works because the loop is short: paste a handle, get a dollar figure, see a rank, share a card, challenge a famous name. FolioWorth keeps that loop and changes the object being priced from a GitHub profile to a portfolio site.

## Goals

- Same URL always returns the same worth, tier, awards, and breakdown.
- Publish the full formula on the site.
- Ship a result card, awards, leaderboard, battle, and share flow.
- Use an original catalog/gallery design, not a GitWorth visual clone.
- Stay on Cloudflare Pages at `folioworth.pages.dev`.

## Non-goals

- Real appraisals, hiring advice, or SEO audits.
- Login, payments, or private-site crawling.
- WebGL, 3D coins, or copying GitWorth's copper/orange look.
- Scoring network speed, Lighthouse, or anything that changes between requests.

## Anti-goals

- A different dollar amount on refresh for an unchanged page.
- Hidden weights.
- A SaaS dashboard of identical cards.

## Reference notes

Product references:

- GitWorth (`my.gitworth.workers.dev`): lookup, published formula, top-500 board, podium, compare-to-famous, share card, 24h refresh.
- CFWorth: published weights, leaderboard of checked profiles, beat-the-legend battle.

Design references, from Awwwards cache and live captures. Live Awwwards detail pages returned HTTP 403 during planning, so DNA came from cached cards, element posters, and live captures:

- Studio Loum: white catalog field, numbered works, quiet labels, lots as objects.
- Creative Reference Library: archival index, oversized catalog type, numbered identity.
- Carter Ogunsola: personal portfolio as a person, not a dashboard.
- Julie Cate Christman: editorial portfolio page, work first, spare chrome.
- Current FolioWorth: keep the one-question hero, replace the empty lower page.
- GitWorth capture: keep podium + formula + battle structure, not the dark coin art.

## Design direction

FolioWorth is a gallery accession desk. A portfolio is a lot. The result is a catalog card with a stamped price.

Palette:

- `--paper`: `#F2F3EF`
- `--ink`: `#161616`
- `--rule`: `#D4D6D0`
- `--stamp`: `#C4332A`
- `--brass`: `#8A7040`
- `--card`: `#FBFBF8`

Type:

- Display: Instrument Serif
- UI: Schibsted Grotesk
- No monospace labels, no all-caps eyebrows, no middle-dot meta strings

Layout:

- One page.
- Hero: the question, URL field, example lots.
- After lookup: catalog card, awards, breakdown, share/battle.
- Below: leaderboard with a 3-lot podium, then ranks 4-100.
- Footer: published formula.

Motion:

- One result reveal: the price stamps onto the card.
- Optional count-up of the dollar figure.
- `prefers-reduced-motion: reduce` skips stamp and count-up.
- No per-section fade-up entrances.

Mobile:

- Hero, card, and leaderboard stack.
- Podium becomes a vertical top 3.
- Hit targets stay at least 44px.

## Product features

1. Lookup by URL, no sign-in.
2. Result catalog card: host, worth, tier, rank, percent of Brittany Chiang, awards.
3. Breakdown of every scoring line.
4. Awards earned by published rules.
5. Leaderboard of successful lookups plus featured portfolios.
6. Battle two URLs. Higher worth wins. Equal worth is a draw.
7. Share to X and copy link. Share URL is `/?url=<normalized>`.
8. Formula section with every weight.
9. 24-hour cache keyed by normalized URL.

## URL rules

Normalize before fetch and cache:

- Add `https://` if the scheme is missing.
- Lowercase the host.
- Strip `www.`.
- Strip hash and query.
- Strip a trailing slash except for the origin root.
- Allow only `http` and `https`.
- Block localhost, `.local`, and private IPv4 ranges.

The cache key is the normalized URL.

## Deterministic scoring

The scorer reads only the fetched HTML, final URL, status, and HTTPS flag. It never uses response time, random numbers, or the current clock except for cache expiry.

If the same normalized URL is looked up again within 24 hours, return the cached result unchanged.

### Signals

From HTML and the final URL:

- `statusOk`: status is 200-399
- `https`: final URL is HTTPS
- `titleLen`, `descriptionLen`
- `hasOg`, `hasFavicon`, `hasViewport`, `hasCanonical`, `hasLang`
- `h1Count`, `imgCount`, `imgAltCount`
- `hasCustomFont`
- `wordCount`: words longer than 2 characters from visible text plus embedded script text
- `linkCount`, `internalLinkCount`
- `hasWork`: text matches project, work, case study, selected work, or portfolio
- `hasGithub`, `hasLinkedin`, `hasMail`
- `customDomain`: host has exactly two labels
- `templateHost`: host or first 4000 HTML chars match wix, squarespace, cargo.site, carrd.co, webflow.io, github.io, vercel.app, or netlify.app
- `htmlBytes`

### Line items

Round every line to the nearest $25 after the raw amount is computed.

| Line | Rule |
| --- | --- |
| Starting value | `$4,000` |
| Live page | `$1,500` if `statusOk`, else `$200` |
| HTTPS | `$800` if `https`, else `$100` |
| Identity | title `$1,400` if `titleLen >= 8` else `$200`; description `$1,600` if `descriptionLen >= 40` else `$200`; OG `$1,200` if `hasOg` else `$100`; favicon `$400` if `hasFavicon` else `$50` |
| Craft | viewport `$1,400` or `$100`; h1 `$1,200` if `h1Count === 1`, `$400` if `h1Count > 1`, else `$50`; custom font `$2,000` or `$200`; images `min(2000, 300 + imgAltCount * 80)` if `imgCount > 0` else `$50`; canonical `$400` or `$50`; lang `$300` or `$0` |
| Work shown | if `hasWork`: `$7,000 + min(12000, round(sqrt(linkCount + internalLinkCount) * 700))`, else `$200` |
| Writing | `min(14000, round(sqrt(max(wordCount, 1)) * 240))` |
| Page depth | `min(8000, round(sqrt(max(htmlBytes, 1)) * 16))` |
| Contact trail | GitHub `$1,400`, LinkedIn `$1,200`, mail `$1,000`; if none, `$50` |
| Custom domain | `$2,800` if `customDomain`, else `$400` |
| Template host | `-$1,500` if `templateHost` |

Then:

- If `hasWork` is false, multiply the sum by `0.45`.
- If `wordCount < 80`, multiply the sum by `0.75`.
- `worth = max(1500, round(sum / 25) * 25)`

Response time is not a line item.

### Tiers

- Canon: `worth >= 120000`
- Signature: `worth >= 85000`
- Studio: `worth >= 55000`
- Hireable: `worth >= 32000`
- Side project: `worth >= 16000`
- Sketch: otherwise

### Awards

A site can earn more than one award. Awards do not change the dollar worth.

- Custom Domain: `customDomain`
- Open Trail: `hasGithub`
- Complete Card: `hasOg && hasFavicon && descriptionLen >= 40`
- Case Study: `hasWork && wordCount >= 400`
- Catalog Ready: `hasViewport && h1Count === 1 && titleLen >= 8`
- Thin Lot: `!hasWork || wordCount < 80`

### Comparison

Always compare to Brittany Chiang. After the new formula is implemented, score `https://brittanychiang.com` once, store that worth as `BENCHMARK_WORTH`, and use it for every percent calculation:

`percent = round((worth / BENCHMARK_WORTH) * 1000) / 10`

If Brittany's site cannot be scored during that calibration, keep the last published benchmark and show it on the formula section.

## Leaderboard

- KV key `board:v1` stores the latest result per normalized host.
- Featured hosts are scored on first board read if missing: `brittanychiang.com`, `leerob.com`, `rauno.me`, `paco.me`.
- Sort by worth descending, then host ascending.
- Show top 100. Every scored host still gets a rank.
- A new lookup replaces that host's previous worth.

## Battle

- Input: two URLs.
- Score both with the same function and cache.
- Higher worth wins. Equal worth is a draw.
- Show both cards and the dollar gap.

## Share card

The result card is the share object. It shows host, worth, tier, awards, rank, and percent of Brittany Chiang. Share text:

`My portfolio is worth $X on FolioWorth. Y% of Brittany Chiang. What's yours?`

## Architecture

Cloudflare Pages:

- Static UI in `public/`
- Pages Functions in `functions/`
- KV namespace `FOLIOWORTH` for cache and leaderboard

Pure scoring lives in `functions/lib/` so Node tests can import it without Workers.

## Copy

- Hero: `How much is your portfolio worth?`
- Button: `Appraise`
- Disclaimer: `Playful estimate from public page signals. Not a real appraisal.`
- Empty board: `No lots catalogued yet. Appraise a portfolio to open the board.`

## Success

- Two lookups of the same unchanged URL return the same worth.
- The formula on the page matches the code.
- A visitor can appraise, see awards and rank, share, battle, and find the lot on the board.
- The live Pages URL stays `https://folioworth.pages.dev`.
