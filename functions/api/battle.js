import { appraiseUrl } from "../lib/appraise.js";
import { ensureFeatured, rankForHost, writeBoardRows } from "../lib/board.js";

export async function onRequest(context) {
  const incoming = new URL(context.request.url);
  const a = incoming.searchParams.get("a") || "";
  const b = incoming.searchParams.get("b") || "";

  try {
    const [left, right] = await Promise.all([
      appraiseUrl(a, context.env),
      appraiseUrl(b, context.env),
    ]);
    const ranked = await writeBoardRows(context.env, [left, right]);
    left.rank = left.successful === false ? null : rankForHost(ranked, left.host);
    right.rank = right.successful === false ? null : rankForHost(ranked, right.host);

    if (context.waitUntil) {
      context.waitUntil(ensureFeatured(context.env, appraiseUrl).catch(() => {}));
    }

    let winner = "draw";
    if (left.worth > right.worth) winner = "a";
    if (right.worth > left.worth) winner = "b";

    return json({
      a: left,
      b: right,
      winner,
      gap: Math.abs(left.worth - right.worth),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not run that battle.";
    return json({ error: message }, 400);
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
