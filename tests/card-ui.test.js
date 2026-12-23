import test from "node:test";
import assert from "node:assert/strict";
import { awardsFor } from "../functions/lib/awards.js";
import {
  AWARD_CATALOG,
  TIER_ORDER,
  breakdownSummary,
  cursorLabels,
  escapeHtml,
  money,
  renderCard,
  safeHttpUrl,
  serialFor,
  shareTextFor,
  tierInfo,
} from "../public/card.js";

test("money formats whole US dollars", () => {
  assert.equal(money(41925), "$41,925");
  assert.equal(money(0), "$0");
});

test("safeHttpUrl blocks non-http protocols", () => {
  assert.equal(safeHttpUrl("javascript:alert(1)"), "#");
  assert.equal(safeHttpUrl("data:text/html,hi"), "#");
  assert.equal(safeHttpUrl("not a url"), "#");
  assert.equal(safeHttpUrl("https://example.com/"), "https://example.com/");
});

test("tierInfo covers all six published tiers", () => {
  const codes = new Set();
  for (const tier of TIER_ORDER) {
    const info = tierInfo(tier);
    assert.equal(info.code && Boolean(info.icon) && Boolean(info.line), true);
    codes.add(info.code);
  }
  assert.equal(codes.size, 6);
});

test("serialFor and cursorLabels are deterministic", () => {
  assert.equal(serialFor("rauno.me"), serialFor("rauno.me"));
  assert.match(serialFor("rauno.me"), /^FW-[A-Z0-9]{5}$/);
  const labels = cursorLabels("rauno.me");
  assert.equal(labels.length, 3);
  assert.equal(labels[0], "you");
  assert.equal(new Set(labels).size, 3);
});

test("every backend award is present in the UI catalog", () => {
  const cases = [
    { customDomain: true, hasGithub: true, hasOg: true, hasFavicon: true, descriptionLen: 60, hasWork: true, wordCount: 600, hasViewport: true, h1Count: 1, titleLen: 20 },
    { customDomain: false, hasGithub: false, hasOg: false, hasFavicon: false, descriptionLen: 0, hasWork: false, wordCount: 10, hasViewport: false, h1Count: 0, titleLen: 2 },
  ];
  for (const metrics of cases) {
    const names = awardsFor(metrics);
    assert.ok(names.length > 0);
    for (const name of names) {
      assert.ok(AWARD_CATALOG.some((entry) => entry.name === name), `missing catalog entry for ${name}`);
    }
  }
});

test("breakdownSummary reconciles subtotal and delta to final worth", () => {
  const summary = breakdownSummary({
    worth: 12000,
    breakdown: [
      { label: "Starting value", amount: 4000 },
      { label: "Template host", amount: -1500 },
    ],
  });
  assert.equal(summary.subtotal, 2500);
  assert.equal(summary.subtotal + summary.delta, summary.worth);
});

test("renderCard escapes untrusted host strings and never renders raw HTML injection", () => {
  const hostile = 'evil.com"><script>alert(1)</script>';
  const html = renderCard({
    url: "https://evil.com",
    host: hostile,
    worth: 5000,
    tier: "Sketch",
    awards: [],
    rank: 9,
    compare: { name: "Brittany Chiang", percent: 12 },
  });
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.equal(html.includes("><script>"), false);
  assert.ok(html.includes(escapeHtml(hostile)));
  assert.equal(escapeHtml(`"onload="x'`), "&quot;onload=&quot;x&#39;");
});

test("shareTextFor includes price and benchmark percent", () => {
  const text = shareTextFor({ worth: 41925, tier: "Studio", compare: { name: "Brittany Chiang", percent: 100 } });
  assert.match(text, /\$41,925/);
  assert.match(text, /100%/);
});
