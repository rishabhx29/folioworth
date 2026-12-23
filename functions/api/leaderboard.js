import { appraiseUrl } from "../lib/appraise.js";
import { ensureFeatured, rankBoard, readBoard } from "../lib/board.js";

export async function onRequest(context) {
  try {
    await ensureFeatured(context.env, appraiseUrl);

    const url = new URL(context.request.url);
    const rawLimit = Number.parseInt(url.searchParams.get("limit") || "100", 10);
    const rawOffset = Number.parseInt(url.searchParams.get("offset") || "0", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(1000, Math.max(1, rawLimit)) : 100;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

    const ranked = rankBoard(await readBoard(context.env));
    const rows = ranked.slice(offset, offset + limit);
    const total = ranked.length;

    return json({
      rows,
      total,
      limit,
      offset,
      updatedAt: Date.now(),
      empty: total === 0,
      message: total === 0 ? "No portfolios on the board yet. Appraise a portfolio to take #1." : null,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not load the board.";
    return json({ error: message, rows: [], total: 0, empty: true }, 500);
  }
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}
