import test from "node:test";
import assert from "node:assert/strict";
import { awardsFor } from "../functions/lib/awards.js";
import {
  AWARD_CATALOG,
  FINISHES,
  TIER_ORDER,
  breakdownSummary,
  escapeHtml,
  guillocheParams,
  money,
  normalizeFinish,
  renderTag,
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

test("tierInfo covers all six published tiers in ascending order", () => {
  assert.deepEqual(TIER_ORDER, ["Sketch", "Side project", "Hireable", "Studio", "Signature", "Canon"]);
  for (const tier of TIER_ORDER) {
    const info = tierInfo(tier);
    assert.ok(info.range && info.name);
  }
});

test("serialFor and guillocheParams are deterministic per domain", () => {
  assert.equal(serialFor("rauno.me"), serialFor("rauno.me"));
  assert.match(serialFor("rauno.me"), /^FW-[A-Z0-9]{5}$/);
  assert.deepEqual(guillocheParams("rauno.me"), guillocheParams("rauno.me"));
  assert.notDeepEqual(guillocheParams("rauno.me"), guillocheParams("leerob.com"));
});

test("normalizeFinish maps legacy finishes and unknown values safely", () => {
  for (const f of FINISHES) assert.equal(normalizeFinish(f.id), f.id);
  assert.equal(normalizeFinish("link"), "cadmium");
  assert.equal(normalizeFinish("ink"), "graphite");
  assert.equal(normalizeFinish("holo"), "alloy");
  assert.equal(normalizeFinish("paper"), "porcelain");
  assert.equal(normalizeFinish("bogus"), "cadmium");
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

test("renderTag escapes untrusted host strings and never renders raw HTML injection", () => {
  const hostile = 'evil.com"><script>alert(1)</script>';
  const html = renderTag({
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
