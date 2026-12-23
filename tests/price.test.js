import test from "node:test";
import assert from "node:assert/strict";
import { normalizeUrl } from "../functions/lib/normalize.js";
import { inspectHtml } from "../functions/lib/inspect.js";
import { pricePage } from "../functions/lib/price.js";
import { readFileSync } from "node:fs";

test("normalize strips www, query, hash, and trailing slash", () => {
  assert.equal(normalizeUrl("https://www.Example.com/work/?x=1#top").toString(), "https://example.com/work");
});

test("same HTML prices the same twice", () => {
  const html = readFileSync("tests/fixtures/studio.html", "utf8");
  const metrics = inspectHtml(html, new URL("https://studio.example"));
  const a = pricePage(metrics, { status: 200, https: true, host: "studio.example" });
  const b = pricePage(metrics, { status: 200, https: true, host: "studio.example" });
  assert.deepEqual(a, b);
});

test("thin fixture stays Sketch", () => {
  const html = readFileSync("tests/fixtures/thin.html", "utf8");
  const metrics = inspectHtml(html, new URL("https://example.com"));
  const result = pricePage(metrics, { status: 200, https: true, host: "example.com" });
  assert.equal(result.tier, "Sketch");
});
