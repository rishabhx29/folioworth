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
const SNAPSHOT_KV_TTL_S = 60;
const SEED_TIMEOUT_MS = 6500;
const MAX_LIST_PAGES = 50;

// Per-isolate caches. Authoritative data lives under one KV key per host so
// concurrent scores never overwrite each other's entries.
let boardCache = { at: 0, rows: null };
let memoryRows = new Map();
let seedPromise = null;

export function resetBoardState() {
  boardCache = { at: 0, rows: null };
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
  const raw = await kv.get(key);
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
  boardCache = { at: Date.now(), rows };
  try {
    await kv.put(SNAPSHOT_KEY, JSON.stringify({ updatedAt: boardCache.at, rows }), {
      expirationTtl: SNAPSHOT_KV_TTL_S,
    });
  } catch {
    // Snapshot is only a read accelerator; entries are already persisted.
  }
}

export async function readBoard(env) {
  if (Date.now() - boardCache.at < SNAPSHOT_TTL_MS && boardCache.rows) {
    return boardCache.rows.map((row) => ({ ...row }));
  }

  const kv = env?.FOLIOWORTH;
  if (!kv) return dedupeRows([...memoryRows.values()]);

  try {
    const snap = await kvGetJson(kv, SNAPSHOT_KEY);
    if (snap && Array.isArray(snap.rows) && Date.now() - Number(snap.updatedAt) < SNAPSHOT_TTL_MS) {
      const rows = dedupeRows(snap.rows);
      boardCache = { at: Date.now(), rows };
      return rows.map((row) => ({ ...row }));
    }

    const rows = await listAllEntryRows(kv);
    await saveSnapshot(kv, rows);
    return rows.map((row) => ({ ...row }));
  } catch {
    return boardCache.rows ? boardCache.rows.map((row) => ({ ...row })) : [];
  }
}

export async function writeBoardRow(env, row) {
  return writeBoardRows(env, [row]);
}

export async function writeBoardRows(env, rows) {
  const now = Date.now();
  const incoming = [];
  for (const raw of rows || []) {
    if (raw?.successful === false) continue;
    const row = normalizeRow({ ...raw, updatedAt: now });
    if (row) incoming.push(row);
  }
  if (!incoming.length) return rankBoard(await readBoard(env));

  const kv = env?.FOLIOWORTH;
  if (!kv) {
    for (const row of incoming) memoryRows.set(row.host, row);
    return rankBoard(dedupeRows([...memoryRows.values()]));
  }

  // Atomic per-host upserts: two people scoring at once cannot drop entries.
  const results = await Promise.allSettled(incoming.map((row) => putEntry(kv, row)));
  const persisted = incoming.filter((_, i) => results[i].status === "fulfilled");

  try {
    // Merge into the latest known snapshot so readers (including this user)
    // see the new score immediately without listing every entry on each score.
    let base = boardCache.rows;
    if (!base) {
      const snap = await kvGetJson(kv, SNAPSHOT_KEY);
      base = Array.isArray(snap?.rows) ? dedupeRows(snap.rows) : await listAllEntryRows(kv);
    }
    await saveSnapshot(kv, dedupeRows([...base, ...persisted]));
  } catch {
    boardCache.at = 0;
  }

  return rankBoard(dedupeRows([...boardCache.rows || [], ...persisted]));
}

function appraiseWithTimeout(appraiseUrl, url, env, ms) {
  return withTimeout(Promise.resolve().then(() => appraiseUrl(url, env)), ms, "Seed appraisal timed out.");
}

async function runSeed(env, appraiseUrl) {
  const kv = env?.FOLIOWORTH;

  // One-time migration from the old single-blob board if it exists.
  if (kv) {
    try {
      const legacy = await kvGetJson(kv, LEGACY_KEY);
      const legacyRows = Array.isArray(legacy) ? legacy : legacy && typeof legacy === "object" ? Object.values(legacy) : [];
      if (legacyRows.length) {
        const clean = legacyRows.map(normalizeRow).filter(Boolean);
        await Promise.allSettled(clean.map((row) => putEntry(kv, row)));
      }
    } catch {
      // Legacy migration is best-effort.
    }
  }

  // Only score featured portfolios that do not already have an entry.
  const targets = FEATURED.map((url) => {
    const host = new URL(url).hostname.replace(/^www\./, "");
    return { url, host };
  });

  let missing = targets;
  if (kv) {
    const existing = await Promise.all(targets.map((t) => kv.get(entryKey(t.host)).then(Boolean).catch(() => true)));
    missing = targets.filter((_, i) => !existing[i]);
  } else {
    missing = targets.filter((t) => !memoryRows.has(t.host));
  }

  const settled = await Promise.allSettled(
    missing.map(({ url }) => appraiseWithTimeout(appraiseUrl, url, env, 8000)),
  );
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
      // Flag is an optimization; entry checks above also prevent duplicates.
    }
  }
  boardCache.at = 0;
}

export async function ensureFeatured(env, appraiseUrl, { timeoutMs = SEED_TIMEOUT_MS } = {}) {
  const kv = env?.FOLIOWORTH;
  if (kv) {
    try {
      if (await kv.get(META_KEY)) return;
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
