import test from "node:test";
import assert from "node:assert/strict";
import {
  readBoard,
  writeBoardRow,
  writeBoardRows,
  rankBoard,
  rankForHost,
  ensureFeatured,
  resetBoardState,
} from "../functions/lib/board.js";
import { onRequest as leaderboardOnRequest } from "../functions/api/leaderboard.js";
import { onRequest as scoreOnRequest } from "../functions/api/score.js";
import { onRequest as battleOnRequest } from "../functions/api/battle.js";

test("API modules and rankForHost resolve cleanly", () => {
  assert.equal(typeof scoreOnRequest, "function");
  assert.equal(typeof battleOnRequest, "function");
  assert.equal(typeof leaderboardOnRequest, "function");
  assert.equal(rankForHost([sampleRow("a.com", 10), sampleRow("b.com", 20)], "a.com"), 2);
  assert.equal(rankForHost([], "missing.com"), null);
});

function createFakeKv({ latencyMs = 2, pageSize = 2 } = {}) {
  const store = new Map();
  const calls = { get: 0, put: 0, list: 0 };
  const pause = () => new Promise((r) => setTimeout(r, latencyMs));

  return {
    store,
    calls,
    async get(key) {
      calls.get += 1;
      await pause();
      return store.has(key) ? store.get(key).value : null;
    },
    async put(key, value, options = {}) {
      calls.put += 1;
      await pause();
      store.set(key, { value, metadata: options.metadata ?? null });
    },
    async list({ prefix = "", limit = 1000, cursor } = {}) {
      calls.list += 1;
      await pause();
      const effectiveLimit = Math.min(limit, pageSize);
      const all = [...store.entries()]
        .map(([name, entry]) => ({ name, metadata: entry.metadata }))
        .filter((k) => k.name.startsWith(prefix))
        .sort((a, b) => a.name.localeCompare(b.name));
      const start = cursor ? Number(cursor) : 0;
      const slice = all.slice(start, start + effectiveLimit);
      const next = start + effectiveLimit;
      const list_complete = next >= all.length;
      return { keys: slice, list_complete, cursor: list_complete ? undefined : String(next) };
    },
  };
}

function sampleRow(host, worth, extra = {}) {
  return {
    host,
    url: `https://${host}/`,
    worth,
    tier: "Studio",
    awards: ["Custom Domain"],
    successful: true,
    ...extra,
  };
}

test("concurrent scores from different hosts never overwrite each other", async () => {
  resetBoardState();
  const kv = createFakeKv({ latencyMs: 5 });
  const env = { FOLIOWORTH: kv };

  await Promise.all(
    Array.from({ length: 40 }, (_, i) => writeBoardRow(env, sampleRow(`site${i}.dev`, 1000 + i * 100))),
  );

  resetBoardState();
  const rows = await readBoard(env);
  assert.equal(rows.length, 40);
  const ranked = rankBoard(rows);
  assert.equal(ranked[0].host, "site39.dev");
  assert.equal(ranked[0].rank, 1);
  assert.equal(ranked[39].host, "site0.dev");
});

test("re-scoring a host updates its entry in place without duplicates", async () => {
  resetBoardState();
  const kv = createFakeKv();
  const env = { FOLIOWORTH: kv };

  await writeBoardRow(env, sampleRow("a.com", 5000, { tier: "Sketch" }));
  await writeBoardRow(env, sampleRow("a.com", 48000, { tier: "Canon" }));
  await writeBoardRow(env, sampleRow("b.com", 12000));

  resetBoardState();
  const ranked = rankBoard(await readBoard(env));
  assert.equal(ranked.length, 2);
  assert.equal(ranked[0].host, "a.com");
  assert.equal(ranked[0].worth, 48000);
  assert.equal(ranked[0].tier, "Canon");
});

test("failed HTTP pages are excluded from board writes", async () => {
  resetBoardState();
  const kv = createFakeKv();
  const env = { FOLIOWORTH: kv };

  await writeBoardRows(env, [sampleRow("ok.com", 9000), sampleRow("down.com", 1500, { successful: false })]);
  resetBoardState();
  const rows = await readBoard(env);
  assert.deepEqual(rows.map((r) => r.host), ["ok.com"]);
});

test("snapshot serves fast reads and list() paginates across cursors", async () => {
  resetBoardState();
  const kv = createFakeKv({ latencyMs: 1, pageSize: 2 });
  const env = { FOLIOWORTH: kv };

  for (let i = 0; i < 9; i += 1) {
    await writeBoardRow(env, sampleRow(`p${i}.com`, 1000 * (i + 1)));
  }

  // Expire memory cache and remove snapshot so a full list rebuild is forced.
  resetBoardState();
  kv.store.delete("board:snapshot:v2");
  kv.calls.list = 0;
  const rebuilt = await readBoard(env);
  assert.equal(rebuilt.length, 9);
  assert.ok(kv.calls.list >= 5, `expected cursor pagination, got ${kv.calls.list} list calls`);

  // Immediate reads hit the cached snapshot, not list().
  kv.calls.list = 0;
  await readBoard(env);
  await readBoard(env);
  assert.equal(kv.calls.list, 0);
});

test("entries missing metadata still load via value fallback", async () => {
  resetBoardState();
  const kv = createFakeKv();
  const env = { FOLIOWORTH: kv };
  const value = JSON.stringify({ ...sampleRow("bare.com", 7777), updatedAt: 123 });
  await kv.put("board:entry:v2:bare.com", value, {});
  resetBoardState();
  kv.store.delete("board:snapshot:v2");
  const rows = await readBoard(env);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].worth, 7777);
});

test("featured seeds run once, never clobber existing entries, and respect meta flag", async () => {
  resetBoardState();
  const kv = createFakeKv({ latencyMs: 0 });
  const env = { FOLIOWORTH: kv };
  let appraiseCalls = 0;
  const fakeAppraise = async (url) => {
    appraiseCalls += 1;
    const host = new URL(url).hostname;
    return sampleRow(host, 30000, { tier: "Hireable" });
  };

  // Pre-existing user score for leerob.com must be preserved.
  await writeBoardRow(env, sampleRow("leerob.com", 51000, { tier: "Signature" }));

  await ensureFeatured(env, fakeAppraise, { timeoutMs: 5000 });
  assert.equal(appraiseCalls, 3); // only the 3 missing featured sites

  const ranked = rankBoard(await readBoard(env));
  assert.equal(ranked.length, 4);
  assert.equal(ranked.find((r) => r.host === "leerob.com").worth, 51000);

  // Second call: meta key is present -> zero appraisals.
  await ensureFeatured(env, fakeAppraise, { timeoutMs: 5000 });
  assert.equal(appraiseCalls, 3);

  // Even if meta flag is lost, existing per-host keys prevent re-scraping.
  kv.store.delete("board:meta:v2");
  resetBoardState();
  await ensureFeatured(env, fakeAppraise, { timeoutMs: 5000 });
  assert.equal(appraiseCalls, 3);
});

test("legacy board:v1 rows are migrated into per-host keys", async () => {
  resetBoardState();
  const kv = createFakeKv({ latencyMs: 0 });
  const env = { FOLIOWORTH: kv };
  await kv.put("board:v1", JSON.stringify([sampleRow("legacy.com", 22250), sampleRow("legacy2.com", 11800)]));

  await ensureFeatured(env, async (url) => sampleRow(new URL(url).hostname, 999), { timeoutMs: 5000 });
  resetBoardState();
  kv.store.delete("board:snapshot:v2");
  const rows = await readBoard(env);
  assert.ok(rows.some((r) => r.host === "legacy.com" && r.worth === 22250));
  assert.ok(rows.some((r) => r.host === "legacy2.com" && r.worth === 11800));
});

test("/api/leaderboard supports limit and offset and returns total", async () => {
  resetBoardState();
  const kv = createFakeKv({ latencyMs: 0 });
  const env = { FOLIOWORTH: kv };
  await kv.put("board:meta:v2", JSON.stringify({ seededAt: Date.now() }));
  await writeBoardRows(env, Array.from({ length: 15 }, (_, i) => sampleRow(`s${i}.com`, 1000 * (i + 1))));
  resetBoardState();
  await kv.put("board:meta:v2", JSON.stringify({ seededAt: Date.now() }));

  const res = await leaderboardOnRequest({
    env,
    request: new Request("https://example.test/api/leaderboard?limit=5&offset=10"),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.total, 15);
  assert.equal(body.limit, 5);
  assert.equal(body.offset, 10);
  assert.equal(body.rows.length, 5);
  assert.equal(body.rows[0].rank, 11);
  assert.equal(body.rows[0].host, "s4.com");
  assert.equal(body.empty, false);
});

test("stale cached list() never regresses a newer snapshot or loses recent writes", async () => {
  resetBoardState();
  const kv = createFakeKv({ latencyMs: 0 });
  const env = { FOLIOWORTH: kv };

  await writeBoardRow(env, sampleRow("a.com", 10000));
  await writeBoardRow(env, sampleRow("b.com", 20000));
  resetBoardState();
  kv.store.delete("board:snapshot:v2");
  const full = await readBoard(env);
  assert.equal(full.length, 2);

  // Simulate PoP-cached list() stuck on only the first host key from an earlier read.
  const realList = kv.list.bind(kv);
  kv.list = async (opts) => {
    const res = await realList(opts);
    if (!opts?.cursor) return { keys: res.keys.filter((k) => k.name.includes("a.com")), list_complete: true };
    return { ...res, list_complete: true };
  };

  // Expire snapshot freshness in KV and memory, then read.
  resetBoardState();
  const snapRaw = JSON.parse(kv.store.get("board:snapshot:v2").value);
  snapRaw.computedAt = Date.now() - 60000;
  kv.store.set("board:snapshot:v2", { value: JSON.stringify(snapRaw), metadata: null });

  const afterStaleList = await readBoard(env);
  assert.equal(afterStaleList.length, 2, "stale list() regressed board to fewer rows");

  // Concurrent write during a slow list() must also survive.
  resetBoardState();
  kv.store.set("board:snapshot:v2", { value: JSON.stringify({ ...JSON.parse(kv.store.get("board:snapshot:v2").value), computedAt: Date.now() - 60000 }), metadata: null });
  const originalList = realList;
  kv.list = async (opts) => {
    const res = await originalList(opts);
    if (!opts?.cursor) {
      await writeBoardRow(env, sampleRow("c.com", 90000));
      // Return a stale list missing c.com and an older snapshot
      return { keys: res.keys.filter((k) => !k.name.includes("c.com")), list_complete: true };
    }
    return { ...res, list_complete: true };
  };
  // Simulate PoP returning cached older snapshot on first read, fresh snapshot after list:
  let getCount = 0;
  const realGet = kv.get.bind(kv);
  kv.get = async (key, opts) => {
    if (key === "board:snapshot:v2") {
      getCount += 1;
      if (getCount === 1) return JSON.stringify(snapRaw);
      if (getCount === 2) return null; // bypass edge cache to central store (post-write)
    }
    return realGet(key, opts);
  };
  const withConcurrent = await readBoard(env);
  assert.ok(withConcurrent.some((r) => r.host === "c.com" && r.worth === 90000), "concurrent write lost after list race");
});

test("in-memory fallback works when KV is not bound", async () => {
  resetBoardState();
  await writeBoardRow({}, sampleRow("mem.com", 15000));
  await writeBoardRow({}, sampleRow("mem2.com", 25000));
  const rows = rankBoard(await readBoard({}));
  assert.equal(rows.length, 2);
  assert.equal(rows[0].host, "mem2.com");
  resetBoardState();
});
