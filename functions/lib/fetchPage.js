import { isBlockedHost } from "./normalize.js";

const MAX_BYTES = 1_500_000;
const FETCH_MS = 8000;
const MAX_HOPS = 5;

export async function fetchPage(target) {
  try {
    return await fetchFollowing(target);
  } catch (error) {
    if (target.hostname.startsWith("www.")) throw error;
    const fallback = new URL(target.toString());
    fallback.hostname = `www.${target.hostname}`;
    if (isBlockedHost(fallback.hostname)) throw error;
    return await fetchFollowing(fallback);
  }
}

async function fetchFollowing(start) {
  let current = new URL(start.toString());

  for (let hop = 0; hop < MAX_HOPS; hop += 1) {
    if (isBlockedHost(current.hostname)) {
      throw new Error("That host cannot be scored.");
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_MS);
    let response;
    try {
      response = await fetch(current.toString(), {
        method: "GET",
        redirect: "manual",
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

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get("location");
      if (!location) throw new Error("Could not reach that site.");
      current = new URL(location, current);
      continue;
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      throw new Error("That URL did not return a web page.");
    }

    return {
      html: await readLimited(response, MAX_BYTES),
      status: response.status,
      finalUrl: current,
      https: current.protocol === "https:",
    };
  }

  throw new Error("That site redirected too many times.");
}

async function readLimited(response, maxBytes) {
  const reader = response.body?.getReader();
  if (!reader) return await response.text();

  const chunks = [];
  let total = 0;
  const timer = setTimeout(() => reader.cancel(), FETCH_MS);
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > maxBytes) throw new Error("That page is too large to score.");
      chunks.push(value);
    }
  } catch (error) {
    if (error && error.name === "AbortError") {
      throw new Error("That site took too long to respond.");
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}
