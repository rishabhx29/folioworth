import { awardsFor } from "./awards.js";
import { fetchPage } from "./fetchPage.js";
import { inspectHtml } from "./inspect.js";
import { normalizeUrl } from "./normalize.js";
import { pricePage } from "./price.js";

export const BENCHMARK = {
  name: "Brittany Chiang",
  url: "https://brittanychiang.com",
  worth: 41925,
};

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

export async function appraiseUrl(raw, env = {}) {
  const target = normalizeUrl(raw);
  const cacheKey = `score:v1:${target.toString()}`;
  const cached = await readCache(env, cacheKey);
  if (cached) return cached;

  const page = await fetchPage(target);
  const host = page.finalUrl.hostname.replace(/^www\./, "");
  const metrics = inspectHtml(page.html, page.finalUrl);
  const priced = pricePage(metrics, { status: page.status, https: page.https });
  const awards = awardsFor(metrics);
  const percent = Math.max(0.1, Math.round((priced.worth / BENCHMARK.worth) * 1000) / 10);
  const successful = isSuccessfulStatus(page.status);

  const result = {
    url: target.toString(),
    host,
    worth: priced.worth,
    tier: priced.tier,
    awards,
    breakdown: priced.breakdown,
    compare: {
      name: BENCHMARK.name,
      url: BENCHMARK.url,
      worth: BENCHMARK.worth,
      percent,
    },
    rank: null,
    cachedAt: Date.now(),
    disclaimer: "Playful estimate from public page signals. Not a real appraisal.",
    successful,
  };

  if (successful) await writeCache(env, cacheKey, result);
  return result;
}

export function isSuccessfulStatus(status) {
  return status >= 200 && status < 400;
}

async function readCache(env, key) {
  if (!env?.FOLIOWORTH) return null;
  try {
    const raw = await env.FOLIOWORTH.get(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.cachedAt || Date.now() - parsed.cachedAt > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function writeCache(env, key, value) {
  if (!env?.FOLIOWORTH) return;
  try {
    await env.FOLIOWORTH.put(key, JSON.stringify(value), { expirationTtl: 60 * 60 * 24 });
  } catch {
    // A failed cache write must not block a score.
  }
}
