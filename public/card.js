import { brandMark, CURSOR_POINTS } from "./icons.js";

export const BENCHMARK_WORTH = 41925;
export const BENCHMARK_NAME = "Brittany Chiang";

export const FINISHES = [
  {
    id: "cadmium",
    label: "Cadmium",
    bg: "#FFD400",
    ink: "#111111",
    priceColor: "#111111",
    muted: "rgba(17, 17, 17, 0.68)",
    hairline: "rgba(17, 17, 17, 0.14)",
    guilloche: "rgba(17, 17, 17, 0.32)",
    cursorFront: "#111111",
    cursorSide: "#5C4800",
    cursorEdge: "rgba(255, 255, 255, 0.2)",
    avaBg: "#111111",
    avaInk: "#FFD400",
    dark: false,
  },
  {
    id: "graphite",
    label: "Graphite",
    bg: "#181818",
    ink: "#F5F4EF",
    priceColor: "#FFD400",
    muted: "rgba(245, 244, 239, 0.62)",
    hairline: "rgba(255, 255, 255, 0.12)",
    guilloche: "rgba(255, 212, 0, 0.3)",
    cursorFront: "#FFD400",
    cursorSide: "#8A6800",
    cursorEdge: "rgba(255, 255, 255, 0.3)",
    avaBg: "#FFD400",
    avaInk: "#111111",
    dark: true,
  },
  {
    id: "alloy",
    label: "Alloy",
    bg: "#D8D8D0",
    ink: "#141414",
    priceColor: "#141414",
    muted: "rgba(20, 20, 20, 0.66)",
    hairline: "rgba(20, 20, 20, 0.16)",
    guilloche: "rgba(20, 20, 20, 0.3)",
    cursorFront: "#FFD400",
    cursorSide: "#2B2B29",
    cursorEdge: "rgba(255, 255, 255, 0.5)",
    avaBg: "#141414",
    avaInk: "#FFD400",
    dark: false,
  },
  {
    id: "porcelain",
    label: "Porcelain",
    bg: "#FFFFFF",
    ink: "#111111",
    priceColor: "#111111",
    muted: "rgba(17, 17, 17, 0.62)",
    hairline: "rgba(17, 17, 17, 0.1)",
    guilloche: "rgba(17, 17, 17, 0.26)",
    cursorFront: "#FFD400",
    cursorSide: "#111111",
    cursorEdge: "rgba(17, 17, 17, 0.14)",
    avaBg: "#111111",
    avaInk: "#FFD400",
    dark: false,
  },
];

const FINISH_MAP = new Map(FINISHES.map((f) => [f.id, f]));
const LEGACY_FINISH = { link: "cadmium", ink: "graphite", holo: "alloy", paper: "porcelain" };

export function normalizeFinish(id) {
  if (FINISH_MAP.has(id)) return id;
  if (LEGACY_FINISH[id]) return LEGACY_FINISH[id];
  return "cadmium";
}

export function isFinish(id) {
  return FINISH_MAP.has(id);
}

export function finishPalette(id) {
  return FINISH_MAP.get(normalizeFinish(id));
}

export function money(value) {
  const n = Math.round(Number(value) || 0);
  return `$${n.toLocaleString("en-US")}`;
}

export function compactMoney(value) {
  const n = Math.round(Number(value) || 0);
  if (Math.abs(n) >= 1000000) return `$${(n / 1000000).toFixed(2).replace(/\.00$/, "")}M`;
  if (Math.abs(n) >= 1000) return `$${(n / 1000).toFixed(n >= 100000 ? 0 : 1).replace(/\.0$/, "")}k`;
  return money(n);
}

export function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function safeHttpUrl(raw) {
  try {
    const u = new URL(String(raw || ""));
    if (u.protocol === "http:" || u.protocol === "https:") return u.href;
    return "#";
  } catch {
    return "#";
  }
}

export const TIER_ORDER = ["Sketch", "Side project", "Hireable", "Studio", "Signature", "Canon"];

export const TIER_INFO = {
  Sketch: { name: "Sketch", min: 0, range: "Under $14,000", blurb: "A rough draft on the web. There is a real site in here somewhere." },
  "Side project": { name: "Side project", min: 14000, range: "$14,000 – $27,999", blurb: "Built over a few weekends and put out into the world." },
  Hireable: { name: "Hireable", min: 28000, range: "$28,000 – $39,999", blurb: "Clear work, real words, and a reason to get in touch." },
  Studio: { name: "Studio", min: 40000, range: "$40,000 – $49,999", blurb: "Polished, considered, and close to the benchmark." },
  Signature: { name: "Signature", min: 50000, range: "$50,000 – $59,999", blurb: "Distinct enough that people remember where they saw it." },
  Canon: { name: "Canon", min: 60000, range: "$60,000+", blurb: "Reference material. Other portfolios get compared to this one." },
};

export function tierInfo(tier) {
  return TIER_INFO[tier] || TIER_INFO.Sketch;
}

export const AWARD_CATALOG = [
  { name: "Custom Domain", positive: true, hint: "Use your own domain instead of a free subdomain." },
  { name: "Open Trail", positive: true, hint: "Link your GitHub profile from the page." },
  { name: "Complete Card", positive: true, hint: "Add a social share image, favicon, and full meta description." },
  { name: "Case Study", positive: true, hint: "Show real project work alongside at least 400 words of writing." },
  { name: "Catalog Ready", positive: true, hint: "One clear h1, a proper title, and a mobile viewport tag." },
  { name: "Thin Lot", positive: false, hint: "Given out for very little work on the page or under 80 words." },
];

export function awardCatalogEntry(name) {
  return AWARD_CATALOG.find((entry) => entry.name === name) || null;
}

export function breakdownMeta(label, amount) {
  const table = {
    "Starting value": "Every page starts on the scale with a base figure.",
    "Live page": "Reachable page with a normal HTTP response.",
    HTTPS: "Served over HTTPS.",
    Identity: "Title, meta description, social share image, and favicon.",
    Craft: "Viewport tag, single h1, custom fonts, image alt text, canonical URL, and html lang.",
    "Work shown": "Links to projects or case studies found on the page.",
    Writing: "Square root of word count, weighted. More substance, more value, with a cap.",
    "Page depth": "Square root of HTML size, weighted and capped.",
    "Contact trail": "GitHub, LinkedIn, or email links so people can reach you.",
    "Custom domain": "Your own domain versus a free template host.",
    "Template host": "Free subdomain penalty (pages.dev, vercel.app, github.io, and similar).",
  };
  return table[label] || (amount < 0 ? "Deduction." : "Part of the published formula.");
}

export function breakdownSummary(data) {
  const breakdown = Array.isArray(data?.breakdown) ? data.breakdown : [];
  const items = breakdown.map((row) => ({ label: String(row.label), amount: Number(row.amount) || 0 }));
  const subtotal = items.reduce((sum, row) => sum + row.amount, 0);
  const worth = Number(data?.worth) || 0;
  const delta = worth - subtotal;
  return { items, subtotal, worth, delta };
}

// Detect multiplier state from the penalty delta so we can name the exact penalty line honestly.
export function penaltyExplanation(data, summary) {
  const awards = Array.isArray(data?.awards) ? data.awards : [];
  const thin = awards.includes("Thin Lot");
  if (summary.delta === 0) return { label: "", detail: "", mult: "" };
  if (thin) {
    return { label: "Thin page penalty", detail: "No linked work (×0.45) or under 80 words (×0.75) applied to the subtotal", mult: "× penalty" };
  }
  return { label: "Penalties and rounding", detail: "Multiplier and nearest $25 rounding applied to the subtotal", mult: "" };
}

export function hashSeed(str) {
  let h = 2166136261 >>> 0;
  const s = String(str || "folioworth");
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function serialFor(host) {
  const alphabet = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
  let x = hashSeed(host) || 1;
  let out = "";
  for (let i = 0; i < 5; i += 1) {
    x = Math.imul(x ^ (x >>> 13), 1597334677) >>> 0;
    out += alphabet[x % alphabet.length];
  }
  return `FW-${out}`;
}

export function guillocheParams(host) {
  const seed = hashSeed(String(host).toLowerCase());
  const f1Options = [5, 7, 9, 11];
  const f2Options = [13, 17, 19, 23];
  const f1 = f1Options[seed % f1Options.length];
  const f2 = f2Options[(seed >>> 4) % f2Options.length];
  const phase1 = ((seed >>> 8) % 6283) / 1000;
  const phase2 = (((seed >>> 17) + 97) % 6283) / 1000;
  return { f1, f2, phase1, phase2 };
}

// Draws the deterministic guilloche rosette onto any 2D canvas context. Pure with respect to ctx.
export function drawGuilloche(ctx, host, cx, cy, radius, color, lineWidth = 1.2) {
  const { f1, f2, phase1, phase2 } = guillocheParams(host);
  const innerR = radius * 0.48;
  const outerR = radius * 0.94;
  const usable = outerR - innerR;
  const rings = 48;
  const steps = 240;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = "round";
  ctx.beginPath();
  for (let i = 0; i < rings; i += 1) {
    const t = i / (rings - 1);
    const baseR = innerR + usable * t;
    const a1 = radius * 0.021;
    const a2 = radius * 0.012;
    for (let s = 0; s <= steps; s += 1) {
      const theta = (s / steps) * Math.PI * 2;
      const r = baseR + a1 * Math.sin(f1 * theta + phase1 + t * 1.5) + a2 * Math.sin(f2 * theta - phase2 - t * 2.2);
      const px = cx + r * Math.cos(theta);
      const py = cy + r * Math.sin(theta);
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.stroke();

  // Machined bezel rings framing the rosette and inner medallion
  ctx.lineWidth = lineWidth * 1.4;
  ctx.globalAlpha = 0.95;
  for (const rr of [radius * 0.99, radius * 1.028, innerR * 0.88]) {
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// Mounts guilloche canvases inside a container (or single element).
export function paintEngravings(root, finishId) {
  if (!root || typeof document === "undefined") return;
  const pal = finishPalette(finishId);
  const canvases = root.matches?.("canvas.tag-engrave") ? [root] : Array.from(root.querySelectorAll("canvas.tag-engrave"));
  for (const canvas of canvases) {
    const host = canvas.dataset.engrave || "folioworth";
    const size = 640;
    if (canvas.width !== size) {
      canvas.width = size;
      canvas.height = size;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    ctx.clearRect(0, 0, size, size);
    drawGuilloche(ctx, host, size / 2, size / 2, size * 0.455, pal.guilloche, size * 0.0034);
  }
}

export function cursorPointsString(offsetX = 0, offsetY = 0) {
  return CURSOR_POINTS.map(([x, y]) => `${x + offsetX},${y + offsetY}`).join(" ");
}

export function cursorEmblemSvg(pal, steps = 8) {
  const layers = [];
  for (let i = steps; i >= 1; i -= 1) {
    layers.push(`<polygon class="ce-side" points="${cursorPointsString(i * 1.3, i * 2.2)}"/>`);
  }
  layers.push(`<polygon class="ce-front" points="${cursorPointsString()}" stroke-width="2" stroke-linejoin="round"/>`);
  return `<svg class="tag-emblem" viewBox="-58 -40 200 228" aria-hidden="true" focusable="false">${layers.join("")}</svg>`;
}

export function drawCursorEmblem(ctx, cx, cy, scale, pal, steps = 8) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  // Rotate around the visual center of the arrow for a slight lean
  ctx.translate(42, 72);
  ctx.rotate(-0.06);
  ctx.translate(-42, -72);

  // Soft studio drop shadow under the whole extrusion
  ctx.save();
  ctx.shadowColor = pal.dark ? "rgba(0,0,0,0.6)" : "rgba(0,0,0,0.24)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetX = 12;
  ctx.shadowOffsetY = 20;
  ctx.beginPath();
  CURSOR_POINTS.forEach(([x, y], idx) => {
    if (idx === 0) ctx.moveTo(x + steps * 1.3, y + steps * 2.2);
    else ctx.lineTo(x + steps * 1.3, y + steps * 2.2);
  });
  ctx.closePath();
  ctx.fillStyle = pal.cursorSide;
  ctx.fill();
  ctx.restore();

  for (let i = steps; i >= 1; i -= 1) {
    ctx.beginPath();
    CURSOR_POINTS.forEach(([x, y], idx) => {
      if (idx === 0) ctx.moveTo(x + i * 1.3, y + i * 2.2);
      else ctx.lineTo(x + i * 1.3, y + i * 2.2);
    });
    ctx.closePath();
    ctx.fillStyle = pal.cursorSide;
    ctx.fill();
  }

  ctx.beginPath();
  CURSOR_POINTS.forEach(([x, y], idx) => {
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.fillStyle = pal.cursorFront;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.lineJoin = "round";
  ctx.strokeStyle = pal.cursorEdge;
  ctx.stroke();
  ctx.restore();
}

export function avatarHtml(host, cls = "") {
  const safeHost = escapeHtml(host || "site");
  const letter = escapeHtml((String(host || "F").replace(/^www\./, "").charAt(0) || "F").toUpperCase());
  const fav = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(String(host || ""))}&sz=64`;
  return `<span class="ava ${cls}" aria-hidden="true"><b>${letter}</b><img src="${fav}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer"></span>`;
}

export function percentOfBenchmark(worth, data) {
  if (data && data.compare && typeof data.compare.percent === "number") return data.compare.percent;
  return Math.max(0.1, Math.round(((Number(worth) || 0) / BENCHMARK_WORTH) * 1000) / 10);
}

export function renderTag(data, finishId = "cadmium", options = {}) {
  const f = finishPalette(finishId);
  const safeFinish = f.id;
  const host = String(data?.host || "your-site.com");
  const worth = Number(data?.worth) || 0;
  const tier = tierInfo(data?.tier || "Sketch").name;
  const percent = percentOfBenchmark(worth, data);
  const rank = data?.rank ? `#${data.rank}` : "";
  const serial = serialFor(host);
  const priceSize = worth >= 1000000 ? "xl" : worth >= 100000 ? "lg" : "md";
  const extraClass = options.className ? ` ${options.className}` : "";

  return `
    <article class="tag-card finish-${safeFinish}${extraClass}" data-tilt-card data-host="${escapeHtml(host)}" data-price-size="${priceSize}" data-finish-card aria-label="${escapeHtml(host)} portfolio worth ${money(worth)}, ${escapeHtml(tier)}">
      <div class="tag-bevel" aria-hidden="true"></div>
      <div class="tag-inner">
        <div class="tag-copy">
          <div class="tag-head">
            ${avatarHtml(host, "tag-ava")}
            <span class="tag-host" title="${escapeHtml(host)}">${escapeHtml(host)}</span>
            ${rank ? `<span class="tag-rank">${escapeHtml(rank)}</span>` : ""}
          </div>
          <div class="tag-value">
            <p class="tag-kicker">Portfolio worth</p>
            <p class="tag-worth" data-count-to="${worth}">${money(worth)}</p>
            <p class="tag-tier">${escapeHtml(tier)}</p>
            <p class="tag-bench">${percent}% of ${BENCHMARK_NAME}</p>
          </div>
          <div class="tag-foot">
            ${brandMark("tag-brand-svg")}
            <span>FolioWorth</span>
            <span class="tag-foot-dot" aria-hidden="true"></span>
            <span class="tag-foot-serial">${serial}</span>
          </div>
        </div>
        <div class="tag-art" aria-hidden="true">
          <canvas class="tag-engrave" data-engrave="${escapeHtml(host)}" width="640" height="640"></canvas>
          ${cursorEmblemSvg(f)}
        </div>
      </div>
      <div class="tag-scanline" aria-hidden="true"></div>
    </article>
  `;
}

export function renderBreakdown(data) {
  const summary = breakdownSummary(data);
  const penalty = penaltyExplanation(data, summary);
  const maxAbs = Math.max(1, ...summary.items.map((row) => Math.abs(row.amount)));
  const rows = summary.items
    .map((row) => {
      const hint = breakdownMeta(row.label, row.amount);
      const cls = row.amount < 0 ? "is-negative" : "";
      const width = Math.max(4, Math.round((Math.abs(row.amount) / maxAbs) * 100));
      const fillCls = row.amount < 0 ? "is-neg" : row.amount >= maxAbs * 0.2 ? "is-accent" : "";
      return `
        <li class="bd-row ${cls}">
          <div class="bd-label"><strong>${escapeHtml(row.label)}</strong><span>${escapeHtml(hint)}</span></div>
          <div class="bd-row-right">
            <span class="bd-amt">${row.amount < 0 ? `−${money(Math.abs(row.amount))}` : money(row.amount)}</span>
            <span class="bd-meter" aria-hidden="true"><span class="bd-meter-fill ${fillCls}" style="width:${width}%"></span></span>
          </div>
        </li>`;
    })
    .join("");

  const penaltyHtml = summary.delta !== 0
    ? `<li class="bd-row bd-penalty">
        <div class="bd-label"><strong>${escapeHtml(penalty.label)}</strong><span>${escapeHtml(penalty.detail)}</span></div>
        <div class="bd-row-right"><span class="bd-amt">${summary.delta < 0 ? `−${money(Math.abs(summary.delta))}` : `+${money(summary.delta)}`}</span></div>
      </li>`
    : "";

  return `
    <div class="breakdown-block">
      <div class="bd-head">
        <h3>Worth breakdown</h3>
        <a class="text-link" href="${escapeHtml(safeHttpUrl(data.url || `https://${data.host}`))}" target="_blank" rel="noopener noreferrer">View source page</a>
      </div>
      <ul class="bd-list">${rows}${penaltyHtml}</ul>
      <div class="bd-total">
        <span>Final worth</span>
        <strong>${money(summary.worth)}</strong>
      </div>
      <p class="bd-note">Rounded to the nearest $25. Same HTML on the same day always lands on the same number. Minimum value is $1,500.</p>
    </div>
  `;
}

export function renderBadges(awards = []) {
  const list = Array.isArray(awards) ? awards : [];
  const earnedSet = new Set(list);
  const earnedHtml = list
    .map((name) => {
      const meta = awardCatalogEntry(name);
      return `<li class="badge-line ${meta && !meta.positive ? "is-thin" : ""}" title="${escapeHtml(meta?.hint || "")}"><span class="badge-dot" aria-hidden="true"></span>${escapeHtml(name)}</li>`;
    })
    .join("");

  const unearned = AWARD_CATALOG.filter((entry) => entry.positive && !earnedSet.has(entry.name));
  const missedHtml = unearned.length
    ? `<details class="missed-awards">
        <summary><span>Badges still up for grabs (${unearned.length})</span></summary>
        <ul class="missed-list">
          ${unearned.map((entry) => `<li><strong>${escapeHtml(entry.name)}</strong><span>${escapeHtml(entry.hint)}</span></li>`).join("")}
        </ul>
      </details>`
    : "";

  return `
    <div class="badges-block">
      <h3>Badges</h3>
      ${earnedHtml ? `<ul class="badge-list">${earnedHtml}</ul>` : `<p class="bd-muted">None earned on this page yet.</p>`}
      ${missedHtml}
      <p class="bd-note">Badges are for bragging rights and never change the price.</p>
    </div>
  `;
}

export function shareTextFor(data) {
  const percent = percentOfBenchmark(data.worth, data);
  return `My portfolio is worth ${money(data.worth)} on FolioWorth. That's ${percent}% of Brittany Chiang. ${tierInfo(data.tier).name} tier.`;
}

export function battleShareText(battle) {
  const a = battle?.a;
  const b = battle?.b;
  if (!a || !b) return "Two portfolios step onto the scale on FolioWorth. See which one is worth more.";
  if (battle.winner === "draw") {
    return `Dead heat: ${a.host} and ${b.host} are both worth ${money(a.worth)} on FolioWorth.`;
  }
  const w = battle.winner === "a" ? a : b;
  const l = battle.winner === "a" ? b : a;
  return `${w.host} (${money(w.worth)}) beats ${l.host} (${money(l.worth)}) by ${money(battle.gap)} on FolioWorth.`;
}

export function shareUrlFor(data) {
  const url = data?.url || (data?.host ? `https://${data.host}` : "https://folioworth.pages.dev");
  return `https://folioworth.pages.dev/?url=${encodeURIComponent(url)}`;
}
