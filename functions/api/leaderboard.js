import { appraiseUrl } from "../lib/appraise.js";
import { ensureFeatured } from "../lib/board.js";

export async function onRequest(context) {
  try {
    const ranked = await ensureFeatured(context.env, appraiseUrl);
    return json({
      rows: ranked.slice(0, 100),
      total: ranked.length,
      empty: ranked.length === 0,
      message: ranked.length === 0 ? "No lots catalogued yet. Appraise a portfolio to open the board." : null,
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
