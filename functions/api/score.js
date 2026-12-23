const MAX_BYTES = 1_500_000;
const FETCH_MS = 8000;

const BENCHMARK = {
  name: "Brittany Chiang",
  url: "https://brittanychiang.com",
  worth: 80825,
};

export async function onRequest(context) {
  if (context.request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders() });
  }

  const incoming = new URL(context.request.url);
  const raw = incoming.searchParams.get("url") || "";

  try {
    const target = normalizeUrl(raw);
    const scored = await scorePortfolio(target);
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

function normalizeUrl(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) throw new Error("Paste a portfolio URL.");

  let value = trimmed;
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;

  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error("That does not look like a URL.");
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Use an http or https URL.");
  }

  if (isBlockedHost(parsed.hostname)) {
    throw new Error("That host cannot be scored.");
  }

  parsed.hash = "";
  return parsed;
}

function isBlockedHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return true;
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local")) return true;
  if (host === "0.0.0.0" || host === "::1" || host === "[::1]") return true;

  const ipv4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const parts = ipv4.slice(1).map(Number);
    if (parts.some((n) => n > 255)) return true;
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
  }

  return false;
}

async function scorePortfolio(target) {
  const started = Date.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_MS);

  let response;
  try {
    response = await fetch(target.toString(), {
      method: "GET",
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent": "FolioWorth/1.0 (+https://folioworth.pages.dev)",
        Accept: "text/html,application/xhtml+xml",
      },
    });
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw new Error("That site took too long to respond.");
    }
    throw new Error("Could not reach that site.");
  } finally {
    clearTimeout(timer);
  }

  const elapsed = Date.now() - started;
  const finalUrl = new URL(response.url || target.toString());
  if (isBlockedHost(finalUrl.hostname)) {
    throw new Error("That host cannot be scored.");
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
    throw new Error("That URL did not return a web page.");
  }

  const html = await readLimited(response, MAX_BYTES);
  const page = inspectHtml(html, finalUrl);
  const scored = pricePage({
    page,
    elapsed,
    status: response.status,
    https: finalUrl.protocol === "https:",
    host: finalUrl.hostname.replace(/^www\./, ""),
  });

  const percent = Math.max(0.1, Math.round((scored.worth / BENCHMARK.worth) * 1000) / 10);

  return {
    url: finalUrl.toString(),
    host: finalUrl.hostname.replace(/^www\./, ""),
    worth: scored.worth,
    tier: scored.tier,
    elapsedMs: elapsed,
    status: response.status,
    breakdown: scored.breakdown,
    signals: page.publicSignals,
    compare: {
      name: BENCHMARK.name,
      url: BENCHMARK.url,
      worth: BENCHMARK.worth,
      percent,
    },
    disclaimer: "Playful estimate from public page signals. Not a real appraisal.",
  };
}

async function readLimited(response, maxBytes) {
  const reader = response.body?.getReader();
  if (!reader) return await response.text();

  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      throw new Error("That page is too large to score.");
    }
    chunks.push(value);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

function inspectHtml(html, finalUrl) {
  const lower = html.toLowerCase();
  const title = textContent(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
  const description = metaContent(html, "description");
  const ogTitle = metaProperty(html, "og:title");
  const ogImage = metaProperty(html, "og:image");
  const viewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  const canonical = /<link[^>]+rel=["']canonical["']/i.test(html);
  const favicon = /<link[^>]+rel=["'][^"']*icon[^"']*["']/i.test(html);
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  const imgCount = (html.match(/<img\b/gi) || []).length;
  const imgAlt = (html.match(/<img\b[^>]*\balt=["'][^"']+["']/gi) || []).length;
  const links = [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)].map((m) => m[1]);
  const visible = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const embedded = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])
    .join(" ");
  const text = `${textContent(visible)} ${textContent(embedded)}`;
  const words = text.split(/\s+/).filter((word) => word.length > 2).length;
  const htmlBytes = html.length;
  const internalLinks = links.filter((href) => href.startsWith("/") || href.includes(finalUrl.hostname)).length;
  const hasGithub = links.some((href) => /github\.com/i.test(href));
  const hasLinkedin = links.some((href) => /linkedin\.com/i.test(href));
  const hasMail = /mailto:/i.test(html) || /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
  const hasWork = /(project|work|case stud|selected work|portfolio)/i.test(text);
  const customFont =
    /fonts\.googleapis|fonts\.gstatic|@font-face|next\/font|font-family\s*:/i.test(html);
  const templateSmell = /(wix\.com|squarespace|cargo\.site|carrd\.co|webflow\.io|github\.io|vercel\.app|netlify\.app)/i.test(
    `${finalUrl.hostname} ${html.slice(0, 4000)}`
  );

  return {
    title,
    description,
    publicSignals: {
      title: Boolean(title),
      description: Boolean(description),
      openGraph: Boolean(ogTitle || ogImage),
      viewport,
      favicon,
      heading: h1Count > 0,
      work: hasWork,
      contact: hasMail || hasLinkedin,
      github: hasGithub,
      customType: customFont,
    },
    metrics: {
      titleLen: title.length,
      descriptionLen: description.length,
      words,
      htmlBytes,
      links: links.length,
      internalLinks,
      imgCount,
      imgAlt,
      h1Count,
      hasGithub,
      hasLinkedin,
      hasMail,
      hasWork,
      customFont,
      templateSmell,
      viewport,
      canonical,
      favicon,
      og: Boolean(ogTitle || ogImage),
      lower,
    },
  };
}

function metaContent(html, name) {
  const re = new RegExp(`<meta[^>]+name=["']${name}["'][^>]*content=["']([^"']*)["']`, "i");
  const reFlip = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*name=["']${name}["']`, "i");
  return textContent(html.match(re)?.[1] || html.match(reFlip)?.[1] || "");
}

function metaProperty(html, property) {
  const re = new RegExp(`<meta[^>]+property=["']${property}["'][^>]*content=["']([^"']*)["']`, "i");
  const reFlip = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*property=["']${property}["']`, "i");
  return textContent(html.match(re)?.[1] || html.match(reFlip)?.[1] || "");
}

function textContent(value) {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function pricePage({ page, elapsed, status, https, host }) {
  const m = page.metrics;
  const parts = [];

  const base = 2800;
  parts.push({ label: "Starting value", amount: base });

  const live = status >= 200 && status < 400 ? 1400 : 150;
  parts.push({ label: "Live page", amount: live });

  const secure = https ? 700 : 80;
  parts.push({ label: "HTTPS", amount: secure });

  const speed = elapsed < 600 ? 1800 : elapsed < 1400 ? 1100 : elapsed < 2800 ? 500 : 120;
  parts.push({ label: "Response time", amount: speed });

  const identity =
    (m.titleLen >= 8 ? 1600 : 180) +
    (m.descriptionLen >= 40 ? 1900 : 220) +
    (m.og ? 1500 : 120) +
    (m.favicon ? 500 : 40);
  parts.push({ label: "Identity", amount: identity });

  const craft =
    (m.viewport ? 1600 : 80) +
    (m.h1Count === 1 ? 1400 : m.h1Count > 0 ? 400 : 40) +
    (m.customFont ? 2400 : 200) +
    (m.imgCount > 0 ? Math.min(2200, 400 + m.imgAlt * 90) : 60) +
    (m.canonical ? 500 : 40);
  parts.push({ label: "Craft", amount: craft });

  const work = m.hasWork
    ? 8200 + Math.min(14600, Math.round(Math.sqrt(m.links + m.internalLinks) * 780))
    : 180;
  parts.push({ label: "Work shown", amount: work });

  const writing = Math.min(16800, Math.round(Math.sqrt(Math.max(m.words, 1)) * 280));
  parts.push({ label: "Writing", amount: writing });

  const depth = Math.min(9200, Math.round(Math.sqrt(Math.max(m.htmlBytes, 1)) * 18));
  parts.push({ label: "Page depth", amount: depth });

  const presence = (m.hasGithub ? 1600 : 0) + (m.hasLinkedin ? 1400 : 0) + (m.hasMail ? 1200 : 60);
  parts.push({ label: "Contact trail", amount: presence });

  const hostBonus = host.split(".").length === 2 ? 3200 : 400;
  parts.push({ label: "Custom domain", amount: hostBonus });

  if (m.templateSmell) {
    parts.push({ label: "Template host", amount: -1800 });
  }

  let factor = 1.7;
  if (!m.hasWork) factor *= 0.42;
  if (m.words < 80) factor *= 0.72;

  const scaled = parts.map((part) => ({
    label: part.label,
    amount: Math.round((part.amount * factor) / 25) * 25,
  }));
  const raw = scaled.reduce((sum, part) => sum + part.amount, 0);
  const worth = Math.max(1600, Math.round(raw / 25) * 25);

  return {
    worth,
    tier: tierFor(worth),
    breakdown: scaled,
  };
}

function tierFor(worth) {
  if (worth >= 140000) return "Canon";
  if (worth >= 95000) return "Signature";
  if (worth >= 62000) return "Studio";
  if (worth >= 36000) return "Hireable";
  if (worth >= 18000) return "Side project";
  return "Sketch";
}
