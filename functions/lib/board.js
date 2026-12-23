const FEATURED = [
  "https://brittanychiang.com",
  "https://leerob.com",
  "https://rauno.me",
  "https://paco.me",
];

const memoryBoard = new Map();

export function rankBoard(rows) {
  return [...rows]
    .sort((a, b) => b.worth - a.worth || a.host.localeCompare(b.host))
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

export async function readBoard(env) {
  if (env?.FOLIOWORTH) {
    const raw = await env.FOLIOWORTH.get("board:v1");
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : Object.values(parsed);
    } catch {
      return [];
    }
  }
  return [...memoryBoard.values()];
}

export async function writeBoardRow(env, row) {
  return writeBoardRows(env, [row]);
}

export async function writeBoardRows(env, rows) {
  const current = await readBoard(env);
  let next = [...current];
  for (const row of rows) {
    if (row.successful === false) continue;
    next = next.filter((item) => item.host !== row.host);
    next.push({
      host: row.host,
      url: row.url,
      worth: row.worth,
      tier: row.tier,
      awards: row.awards,
    });
  }

  try {
    if (env?.FOLIOWORTH) {
      await env.FOLIOWORTH.put("board:v1", JSON.stringify(next));
    } else {
      memoryBoard.clear();
      for (const item of next) memoryBoard.set(item.host, item);
    }
  } catch {
    // A failed board write must not block a score or battle.
  }

  return rankBoard(next);
}

export async function ensureFeatured(env, appraiseUrl) {
  const current = await readBoard(env);
  const have = new Set(current.map((row) => row.host));
  for (const url of FEATURED) {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (have.has(host)) continue;
    try {
      const scored = await appraiseUrl(url, env);
      await writeBoardRow(env, scored);
    } catch {
      // Featured lots that fail to load stay off the board.
    }
  }
  return rankBoard(await readBoard(env));
}

export function rankForHost(rows, host) {
  return rankBoard(rows).find((row) => row.host === host)?.rank ?? null;
}
