import { isBlockedHost } from "./normalize.js";

const MAX_BYTES = 1_500_000;
const FETCH_MS = 8000;

export async function fetchPage(target) {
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

  const finalUrl = new URL(response.url || target.toString());
  finalUrl.hostname = finalUrl.hostname.toLowerCase().replace(/^www\./, "");
  if (isBlockedHost(finalUrl.hostname)) {
    throw new Error("That host cannot be scored.");
  }

  const contentType = response.headers.get("content-type") || "";
  if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
    throw new Error("That URL did not return a web page.");
  }

  return {
    html: await readLimited(response, MAX_BYTES),
    status: response.status,
    finalUrl,
    https: finalUrl.protocol === "https:",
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
    if (total > maxBytes) throw new Error("That page is too large to score.");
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
