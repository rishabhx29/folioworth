const FEATURED = [
  "https://brittanychiang.com",
  "https://leerob.com",
  "https://rauno.me",
  "https://paco.me",
];

const ENTRY_PREFIX = "board:entry:v2:";
const SNAPSHOT_KEY = "board:snapshot:v2";
const META_KEY = "board:meta:v2";
const LEGACY_KEY = "board:v1";
const SNAPSHOT_TTL_MS = 8000;
const KV_GET_CACHE_TTL_S = 30; // Minimum Cloudflare KV allows; avoids 60s default staleness.
const SNAPSHOT_KV_TTL_S = 120;
const SEED_TIMEOUT_MS = 6500;
const MAX_LIST_PAGES = 50;

// Per-isolate cache. Durable truth is one KV entry key per host plus a
// versioned snapshot. Snapshot version = max(row.updatedAt), and is strictly
// monotonic so a cached stale list() can never roll the board backwards.
let boardCache = { at: 0, version: 0, rows: null };
let memoryRows = new Map();
let seedPromise = null;

export function resetBoardState() {
  boardCache = { at: 0, version: 0, rows: null };
  memoryRows = new Map();
  seedPromise = null;
}

export function rankBoard(rows) {
  return dedupeRows(rows)
    .sort((a, b) => b.worth - a.worth || a.host.localeCompare(b.host))
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

export function rankForHost(rows, host) {
  return rankBoard(rows).find((row) => row.host === host)?.rank ?? null;
}

export function normalizeRow(input) {
  if (!input || typeof input !== "object") return null;
  const host = typeof input.host === "string" ? input.host.trim().toLowerCase() : "";
  const worth = Number(input.worth);
  if (!host || !Number.isFinite(worth)) return null;
  const url = typeof input.url === "string" && input.url ? input.url : `https://${host}/`;
  const tier = typeof input.tier === "string" ? input.tier : "Sketch";
  const awards = Array.isArray(input.awards) ? input.awards.filter((a) => typeof a === "string").slice(0, 10) : [];
  const updatedAt = Number.isFinite(Number(input.updatedAt)) ? Number(input.updatedAt) : 0;
  return { host, url, worth, tier, awards, updatedAt };
}

function dedupeRows(rows) {
  const byHost = new Map();
  for (const raw of rows || []) {
    const row = normalizeRow(raw);
    if (row) byHost.set(row.host, row);
  }
  return [...byHost.values()];
}

function versionOf(rows) {
  let max = 0;
  for (const row of rows || []) {
    if (row?.updatedAt > max) max = row.updatedAt;
  }
  return max;
}

function parseSnapshot(raw) {
  if (!raw || !Array.isArray(raw.rows)) return null;
  const rows = dedupeRows(raw.rows);
  const version = Math.max(Number(raw.version) || 0, versionOf(rows));
  const computedAt = Number(raw.computedAt ?? raw.updatedAt) || 0;
  return { version, computedAt, rows };
}

function entryKey(host) {
  return ENTRY_PREFIX + encodeURIComponent(host);
}

function metadataFor(row) {
  let meta = { host: row.host, url: row.url, worth: row.worth, tier: row.tier, awards: row.awards, updatedAt: row.updatedAt };
  let json = JSON.stringify(meta);
  if (json.length > 950) {
    meta = { ...meta, url: `https://${row.host}/`, awards: row.awards.slice(0, 3) };
    json = JSON.stringify(meta);
  }
  return JSON.parse(json);
}

async function withTimeout(promise, ms, message) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(message)), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function kvGetJson(kv, key) {
  const raw = await kv.get(key, { cacheTtl: KV_GET_CACHE_TTL_S });
  if (!raw) return null;
  try {
    return typeof raw === "string" ? JSON.parse(raw) : raw;
  } catch {
    return null;
  }
}

async function putEntry(kv, row) {
  await kv.put(entryKey(row.host), JSON.stringify(row), {
    metadata: metadataFor(row),
  });
}

async function listAllEntryRows(kv) {
  const rows = [];
  let cursor;
  for (let pageNum = 0; pageNum < MAX_LIST_PAGES; pageNum += 1) {
    const page = await kv.list({ prefix: ENTRY_PREFIX, limit: 1000, ...(cursor ? { cursor } : {}) });
    const keys = Array.isArray(page?.keys) ? page.keys : [];
    const missingMeta = [];
    for (const item of keys) {
      const fromMeta = normalizeRow(item?.metadata);
      if (fromMeta) rows.push(fromMeta);
      else if (item?.name) missingMeta.push(item.name);
    }
    if (missingMeta.length) {
      const values = await Promise.all(missingMeta.map((name) => kvGetJson(kv, name).catch(() => null)));
      for (const value of values) {
        const row = normalizeRow(value);
        if (row) rows.push(row);
      }
    }
    if (page?.list_complete || !page?.cursor) break;
    cursor = page.cursor;
  }
  return dedupeRows(rows);
}

async function saveSnapshot(kv, rows) {
  const clean = dedupeRows(rows);
  const version = versionOf(clean);
  const at = Date.now();
  boardCache = { at, version, rows: clean };
  try {
    await kv.put(SNAPSHOT_KEY, JSON.stringify({ version, computedAt: at, rows: clean }), {
      expirationTtl: SNAPSHOT_KV_TTL_S,
    });
  } catch (error) {
    console.warn("Board snapshot write failed:", error?.message || error);
  }
}

export async function readBoard(env) {
  if (boardCache.rows && Date.now() - boardCache.at < SNAPSHOT_TTL_MS) {
    return boardCache.rows.map((row) => ({ ...row }));
  }

  const kv = env?.FOLIOWORTH;
  if (!kv) return dedupeRows([...memoryRows.values()]);

  try {
    const snap = parseSnapshot(await kvGetJson(kv, SNAPSHOT_KEY));
    const cached = boardCache.rows ? { version: boardCache.version, computedAt: boardCache.at, rows: boardCache.rows } : null;
    let best = cached;
    if (snap && (!best || snap.version > best.version || (snap.version === best.version && snap.rows.length >= best.rows.length))) {
      best = snap;
    }

    if (best && Date.now() - best.computedAt < SNAPSHOT_TTL_MS) {
      boardCache = { at: best.computedAt, version: best.version, rows: best.rows };
      return best.rows.map((row) => ({ ...row }));
    }

    // Snapshot aged out: reconcile from authoritative per-host entry keys.
    const listed = await listAllEntryRows(kv);
    const listedVersion = versionOf(listed);

    // Re-read snapshot AFTER list() so concurrent writes made during the list
    // are not overwritten by an older in-flight list response.
    const afterSnap = parseSnapshot(await kvGetJson(kv, SNAPSHOT_KEY));
    const knownVersion = Math.max(best?.version || 0, afterSnap?.version || 0, boardCache.version || 0);

    if (listedVersion >= knownVersion) {
      const rows = dedupeRows([...(afterSnap?.rows || []), ...listed]);
      await saveSnapshot(kv, rows);
      return rows.map((row) => ({ ...row }));
    }

    // list() was served from an older PoP cache: keep the newer known state and
    // do NOT persist the stale list over a newer snapshot.
    const fallback = afterSnap && afterSnap.version >= (best?.version || 0) ? afterSnap : best;
    if (fallback?.rows) {
      boardCache = { at: Date.now(), version: fallback.version, rows: fallback.rows };
      return fallback.rows.map((row) => ({ ...row }));
    }
    await saveSnapshot(kv, listed);
    return listed.map((row) => ({ ...row }));
  } catch (error) {
    console.warn("Board read failed:", error?.message || error);
    return boardCache.rows ? boardCache.rows.map((row) => ({ ...row })) : [];
  }
}

export async function writeBoardRow(env, row) {
  return writeBoardRows(env, [row]);
}

export async function writeBoardRows(env, rows) {
  const incomingValid = [];
  for (const raw of rows || []) {
    if (raw?.successful === false) continue;
    const probe = normalizeRow(raw);
    if (probe) incomingValid.push(probe);
  }
  if (!incomingValid.length) return rankBoard(await readBoard(env));

  const kv = env?.FOLIOWORTH;
  const now = Math.max(Date.now(), (boardCache.version || 0) + 1);
  const incoming = incomingValid.map((r) => ({ ...r, updatedAt: now }));

  if (!kv) {
    for (const row of incoming) memoryRows.set(row.host, row);
    return rankBoard(dedupeRows([...memoryRows.values()]));
  }

  // Atomic per-host upserts: two people scoring at once never drop each other's rows.
  const results = await Promise.allSettled(incoming.map((row) => putEntry(kv, row)));
  results.forEach((r, i) => {
    if (r.status === "rejected") console.warn(`Board entry write failed for ${incoming[i].host}:`, r.reason?.message || r.reason);
  });
  const persisted = incoming.filter((_, i) => results[i].status === "fulfilled");
  if (!persisted.length) {
    boardCache.at = 0;
    return rankBoard(await readBoard(env));
  }

  try {
    let base = boardCache.rows;
    if (!base) {
      const snap = parseSnapshot(await kvGetJson(kv, SNAPSHOT_KEY));
      base = snap?.rows || (await listAllEntryRows(kv).catch(() => []));
    }
    await saveSnapshot(kv, [...base, ...persisted]);
  } catch (error) {
    boardCache = { at: Date.now(), version: now, rows: dedupeRows(persisted) };
  }

  return rankBoard(boardCache.rows || persisted);
}

function appraiseWithTimeout(appraiseUrl, url, env, ms) {
  return withTimeout(Promise.resolve().then(() => appraiseUrl(url, env)), ms, "Seed appraisal timed out.");
}

async function runSeed(env, appraiseUrl) {
  const kv = env?.FOLIOWORTH;

  if (kv) {
    try {
      const legacy = await kvGetJson(kv, LEGACY_KEY);
      const legacyRows = Array.isArray(legacy) ? legacy : legacy && typeof legacy === "object" ? Object.values(legacy) : [];
      const clean = legacyRows.map(normalizeRow).filter(Boolean);
      if (clean.length) await Promise.allSettled(clean.map((row) => putEntry(kv, row)));
    } catch {
      // Legacy migration is best-effort.
    }
  }

  const targets = FEATURED.map((url) => {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return { url, host };
  });

  let missing = targets;
  if (kv) {
    const existing = await Promise.all(
      targets.map((t) => kv.get(entryKey(t.host), { cacheTtl: KV_GET_CACHE_TTL_S }).then(Boolean).catch(() => true)),
    );
    missing = targets.filter((_, i) => !existing[i]);
  } else {
    missing = targets.filter((t) => !memoryRows.has(t.host));
  }

  const settled = await Promise.allSettled(missing.map(({ url }) => appraiseWithTimeout(appraiseUrl, url, env, 8000)));
  const scored = [];
  for (const result of settled) {
    if (result.status === "fulfilled" && result.value && result.value.successful !== false) {
      scored.push(result.value);
    }
  }
  if (scored.length) await writeBoardRows(env, scored);

  if (kv) {
    try {
      await kv.put(META_KEY, JSON.stringify({ seededAt: Date.now(), version: 2 }));
    } catch {
      // Entry existence checks above still prevent duplicate seeds.
    }
  }
  boardCache.at = 0;
}

export async function ensureFeatured(env, appraiseUrl, { timeoutMs = SEED_TIMEOUT_MS } = {}) {
  const kv = env?.FOLIOWORTH;
  if (kv) {
    try {
      if (await kv.get(META_KEY, { cacheTtl: KV_GET_CACHE_TTL_S })) return;
    } catch {
      // Fall through and seed best-effort.
    }
  }

  if (!seedPromise) {
    seedPromise = runSeed(env, appraiseUrl).finally(() => {
      seedPromise = null;
    });
  }

  if (timeoutMs > 0) {
    await withTimeout(seedPromise, timeoutMs, "Seed timed out.").catch(() => {});
  }
}
