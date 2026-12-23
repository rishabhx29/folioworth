import { appraiseUrl } from "../lib/appraise.js";
import { ensureFeatured, rankForHost, writeBoardRow } from "../lib/board.js";

export async function onRequest(context) {
  if (context.request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders() });
  }

  const incoming = new URL(context.request.url);
  const raw = incoming.searchParams.get("url") || "";

  try {
    const scored = await appraiseUrl(raw, context.env);
    await ensureFeatured(context.env, appraiseUrl);
    const ranked = await writeBoardRow(context.env, scored);
    scored.rank = scored.successful === false ? null : rankForHost(ranked, scored.host);
    return json(scored);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not score that URL.";
    return json({ error: message }, 400);
  }
}

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
}

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(),
    },
  });
}
