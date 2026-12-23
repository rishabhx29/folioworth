import test from "node:test";
import assert from "node:assert/strict";
import { inspectHtml } from "../functions/lib/inspect.js";
import { normalizeUrl } from "../functions/lib/normalize.js";
import { tierFor } from "../functions/lib/price.js";
import { isSuccessfulStatus } from "../functions/lib/appraise.js";

test("apostrophes in a description are kept", () => {
  const html = `<html><head><meta name="description" content="I'm a designer shipping selected work for clients."></head></html>`;
  const metrics = inspectHtml(html, new URL("https://studio.example"));
  assert.ok(metrics.descriptionLen >= 40);
});

test("unquoted meta attributes are read", () => {
  const html = `<html><head><meta name=description content=Selected-work-and-case-studies-for-product-teams></head></html>`;
  const metrics = inspectHtml(html, new URL("https://studio.example"));
  assert.ok(metrics.descriptionLen >= 40);
});

test("private IPv6 hosts are rejected", () => {
  assert.throws(() => normalizeUrl("http://[fd00::1]/"), /cannot be scored/);
  assert.throws(() => normalizeUrl("http://[::ffff:127.0.0.1]/"), /cannot be scored/);
});

test("only successful page statuses are board-worthy", () => {
  assert.equal(isSuccessfulStatus(200), true);
  assert.equal(isSuccessfulStatus(503), false);
});

test("top tiers are reachable under the published formula", () => {
  assert.equal(tierFor(62000), "Canon");
  assert.equal(tierFor(52000), "Signature");
});
