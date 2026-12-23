import { icon, brandMark, chipSvg } from "./icons.js";

export const FINISHES = [
  { id: "link", name: "Link Blue" },
  { id: "ink", name: "Midnight" },
  { id: "holo", name: "Holo Foil" },
  { id: "paper", name: "Paper" },
];

export function isFinish(id) {
  return FINISHES.some((f) => f.id === id);
}

export function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export function compactMoney(value) {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}M`;
  if (Math.abs(n) >= 10_000) return `$${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return money(n);
}

export function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function safeHttpUrl(value) {
  try {
    const u = new URL(String(value || ""));
    if (u.protocol === "http:" || u.protocol === "https:") return u.toString();
  } catch {
    // Fall through.
  }
  return "#";
}

export const TIER_ORDER = ["Sketch", "Side project", "Hireable", "Studio", "Signature", "Canon"];

export const TIER_INFO = {
  Sketch: {
    code: "S1",
    color: "#EA580C",
    ink: "#9A3412",
    soft: "#FFF1E8",
    icon: "pen",
    line: "A sketch with a URL. The bones are there — now give it walls.",
    tag: "Raw edition",
  },
  "Side project": {
    code: "S2",
    color: "#7C3AED",
    ink: "#5B21B6",
    soft: "#F1EBFF",
    icon: "rocket",
    line: "Built on a weekend, fueled by stubbornness. People can tell.",
    tag: "Weekend special",
  },
  Hireable: {
    code: "S3",
    color: "#0284C7",
    ink: "#075985",
    soft: "#E7F5FE",
    icon: "briefcase",
    line: "Somewhere, a recruiter just bookmarked this tab.",
    tag: "Recruiter magnet",
  },
  Studio: {
    code: "S4",
    color: "#2242FF",
    ink: "#1B35D6",
    soft: "#E9EEFF",
    icon: "layers",
    line: "Sharp structure, real work, zero template smell.",
    tag: "Clean cut",
  },
  Signature: {
    code: "S5",
    color: "#D97706",
    ink: "#92400E",
    soft: "#FEF3DC",
    icon: "gem",
    line: "Unmistakably yours. The kind of link people save in a folder.",
    tag: "Signature edition",
  },
  Canon: {
    code: "S6",
    color: "#C026D3",
    ink: "#86198F",
    soft: "#FCEBFF",
    icon: "crown",
    line: "Not just a portfolio anymore. Part of the canon.",
    tag: "Hall of fame",
  },
};

export function tierInfo(tier) {
  return TIER_INFO[tier] || TIER_INFO.Sketch;
}

function tierSlug(tier) {
  return String(tier || "Sketch").toLowerCase().replace(/\s+/g, "-");
}

export const AWARD_CATALOG = [
  {
    name: "Custom Domain",
    icon: "globe",
    positive: true,
    flavor: "Your own plot of land on the internet, not a room in someone else's subdomain.",
    hint: "Serve your site on a root domain like you.com.",
  },
  {
    name: "Open Trail",
    icon: "github",
    positive: true,
    flavor: "Links out to GitHub. Show the receipts behind the pretty pixels.",
    hint: "Link to your GitHub profile from the page.",
  },
  {
    name: "Complete Card",
    icon: "sparkles",
    positive: true,
    flavor: "Favicon, Open Graph tags, and a real description. Unfurls like a pro.",
    hint: "Add a favicon, an og:title tag, and a meta description of 40+ characters.",
  },
  {
    name: "Case Study",
    icon: "file",
    positive: true,
    flavor: "Real projects and enough words to explain what you actually did.",
    hint: "Mention projects or case studies and write at least 400 words.",
  },
  {
    name: "Catalog Ready",
    icon: "award",
    positive: true,
    flavor: "Viewport, one clear H1, and a proper page title. Fundamentals, respected.",
    hint: "Add a viewport tag, a title of 8+ characters, and exactly one h1.",
  },
  {
    name: "Thin Lot",
    icon: "scroll",
    positive: false,
    flavor: "Light on words or projects. Every great site started a little thin.",
    hint: "Add a work section and write at least 80 words to shake this off.",
  },
];

export function awardCatalogEntry(name) {
  return AWARD_CATALOG.find((a) => a.name === name) || null;
}

export function breakdownMeta(label, amount) {
  switch (label) {
    case "Starting value":
      return { icon: "tag", note: "Everyone starts on the board." };
    case "Live page":
      return amount >= 1000
        ? { icon: "zap", note: "Responded live with a 2xx or 3xx status." }
        : { icon: "alert", note: "Did not return a clean 2xx/3xx response." };
    case "HTTPS":
      return amount >= 800
        ? { icon: "shield", note: "Served over HTTPS. Padlock intact." }
        : { icon: "alert", note: "Final URL is not on HTTPS." };
    case "Identity":
      return { icon: "type", note: "Page title, meta description, OG tags, and favicon." };
    case "Craft":
      return { icon: "palette", note: "Viewport, H1 structure, fonts, alt text, canonical, and lang." };
    case "Work shown":
      return amount > 1000
        ? { icon: "layers", note: "Work mentioned on the page, scaled by link count." }
        : { icon: "layers", note: "No work or projects section spotted in the text." };
    case "Writing":
      return { icon: "pen", note: "Square root of word count × $240 (up to $14k)." };
    case "Page depth":
      return { icon: "code", note: "Square root of HTML size — substance over a blank shell." };
    case "Contact trail":
      return { icon: "contact", note: "GitHub ($1.4k), LinkedIn ($1.2k), and email ($1k) links." };
    case "Custom domain":
      return amount >= 2800
        ? { icon: "globe", note: "Root domain like you.com. You own the URL." }
        : { icon: "globe", note: "Multi-part host or subdomain (like name.pages.dev)." };
    case "Template host":
      return { icon: "info", note: "Hosted template or platform subdomain. Go custom!" };
    default:
      return { icon: "tag", note: "Published signal from the page HTML." };
  }
}

export function breakdownSummary(data) {
  const items = (data?.breakdown || []).map((part) => ({
    label: String(part.label),
    amount: Number(part.amount) || 0,
    ...breakdownMeta(String(part.label), Number(part.amount) || 0),
  }));
  const subtotal = items.reduce((sum, r) => sum + r.amount, 0);
  const worth = Number(data?.worth) || 0;
  const delta = worth - subtotal;
  const maxAbs = Math.max(1, ...items.map((r) => Math.abs(r.amount)));
  const positiveTotal = Math.max(1, items.filter((r) => r.amount > 0).reduce((s, r) => s + r.amount, 0));
  return { items, subtotal, worth, delta, maxAbs, positiveTotal };
}

export function hashSeed(input) {
  const str = String(input || "");
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function serialFor(host) {
  const h = hashSeed(host).toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "X");
  return `FW-${h.slice(0, 5).padStart(5, "0")}`;
}

const CURSOR_POOL = ["recruiter", "client", "cofounder", "future boss", "design lead", "fellow dev", "art director"];

export function cursorLabels(host) {
  const h = hashSeed(`${host}:cursors`);
  const len = CURSOR_POOL.length;
  const i = h % len;
  const j = (i + 1 + (h % (len - 1))) % len;
  return ["you", CURSOR_POOL[i], CURSOR_POOL[j]];
}

export function avatarHtml(host, cls = "") {
  const safeHost = escapeHtml(host);
  const initial = escapeHtml(String(host || "?").replace(/^www\./, "").charAt(0).toUpperCase());
  const hue = hashSeed(host) % 360;
  const favUrl = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(host)}&sz=64`;
  return `<span class="site-ava ${cls}" style="--ava-hue:${hue}"><b aria-hidden="true">${initial}</b><img src="${favUrl}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-host-label="${safeHost}"></span>`;
}

export function tierPillHtml(tier, extraClass = "") {
  const info = tierInfo(tier);
  return `<span class="tier-pill ${extraClass}" style="--tier-color:${info.color};--tier-ink:${info.ink};--tier-soft:${info.soft}">${icon(info.icon)}<span>${escapeHtml(tier)}</span></span>`;
}

export function renderCardArt(data) {
  const info = tierInfo(data.tier);
  const labels = cursorLabels(data.host);
  const seedHue = hashSeed(data.host) % 360;
  const shortHost = escapeHtml(String(data.host || "").slice(0, 24));
  return `
    <div class="card-art" style="--tier-accent:${info.color};--seed-hue:${seedHue}">
      <div class="art-orbit" aria-hidden="true"></div>
      <div class="mini-browser">
        <div class="mb-bar">
          <span class="mb-dots"><i></i><i></i><i></i></span>
          <span class="mb-url">${shortHost}</span>
        </div>
        <div class="mb-body">
          <div class="mb-hero">
            <div class="mb-portrait"><span></span></div>
            <div class="mb-copy"><i class="l1"></i><i class="l2"></i><i class="l3"></i></div>
          </div>
          <div class="mb-grid"><i></i><i></i><i></i><i></i></div>
        </div>
      </div>
      <span class="art-seal" aria-hidden="true">${icon(info.icon)}</span>
      <div class="m-cursor mc-1" aria-hidden="true">${cursorSvg("#2242FF")}<span>${escapeHtml(labels[0])}</span></div>
      <div class="m-cursor mc-2" aria-hidden="true">${cursorSvg("#F43F5E")}<span>${escapeHtml(labels[1])}</span></div>
      <div class="m-cursor mc-3" aria-hidden="true">${cursorSvg("#0EA5E9")}<span>${escapeHtml(labels[2])}</span></div>
    </div>
  `;
}

export function cursorSvg(fill = "#2242FF") {
  return `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 3 20 11.5l-7.4 1.6 4.2 7.4-3.4 1.9-4.2-7.4L4 20V3Z" fill="${fill}" stroke="#fff" stroke-width="1.8" stroke-linejoin="round"/></svg>`;
}

export function renderCard(data, { finish = "link", stamp = true, animateNumber = false, className = "" } = {}) {
  const safeFinish = isFinish(finish) ? finish : "link";
  const info = tierInfo(data.tier);
  const worth = Number(data.worth) || 0;
  const percent = Number(data.compare?.percent) || 0;
  const barWidth = Math.min(100, Math.max(2, percent));
  const aboveBench = percent >= 100;
  const rankHtml =
    data.rank != null
      ? `<span class="card-rank">${icon("trophy")}#${Number(data.rank)}</span>`
      : `<span class="card-rank card-grade">Grade ${info.code}</span>`;
  const siteUrl = safeHttpUrl(data.url);

  return `
    <article class="fw-card finish-${safeFinish}${stamp ? " card-enter" : ""} ${className}" data-host="${escapeHtml(data.host)}" data-tier="${escapeHtml(data.tier)}" style="--tier-accent:${info.color};--seed-hue:${hashSeed(data.host) % 360}" data-tilt-card>
      <div class="fw-card-surface" aria-hidden="true"></div>
      <div class="fw-card-grid" aria-hidden="true"></div>
      <div class="fw-card-glare" aria-hidden="true"></div>
      <div class="fw-card-inner">
        <div class="fw-col-info">
          <div class="fw-topline">
            <span class="fw-serial">NO. ${serialFor(data.host)}</span>
            ${chipSvg()}
          </div>
          <div class="fw-owner">
            ${avatarHtml(data.host, "ava-md")}
            <a class="fw-host" href="${escapeHtml(siteUrl)}" target="_blank" rel="noopener noreferrer" title="Open ${escapeHtml(data.host)}">${escapeHtml(data.host)}</a>
          </div>
          <p class="fw-kicker">Portfolio worth</p>
          <p class="fw-worth" ${animateNumber ? `data-count-to="${worth}"` : ""}>${money(worth)}</p>
          <div class="fw-meta-row">
            ${tierPillHtml(data.tier)}
            ${rankHtml}
          </div>
          <div class="fw-bench${aboveBench ? " is-above" : ""}">
            <div class="fw-bench-track"><span style="width:${barWidth}%"></span></div>
            <p><strong>${escapeHtml(percent)}%</strong> of ${escapeHtml(data.compare?.name || "Brittany Chiang")}</p>
          </div>
          <div class="fw-foot">
            <span class="fw-brand">${brandMark()}<b>FolioWorth</b></span>
            <span class="fw-domain">folioworth.pages.dev</span>
          </div>
        </div>
        <div class="fw-col-art">
          ${renderCardArt(data)}
        </div>
      </div>
    </article>
  `;
}

export function renderBreakdown(data) {
  const summary = breakdownSummary(data);
  const palette = ["#2242FF", "#5B7CFF", "#8B5CF6", "#0EA5E9", "#10B981", "#F59E0B", "#EC4899", "#6366F1", "#14B8A6", "#F97316"];
  let positiveIndex = 0;

  const segments = summary.items
    .filter((r) => r.amount > 0)
    .map((r) => {
      const color = palette[positiveIndex % palette.length];
      positiveIndex += 1;
      const pct = (r.amount / summary.positiveTotal) * 100;
      return `<span style="width:${pct}%;background:${color}" title="${escapeHtml(r.label)}: ${money(r.amount)}"></span>`;
    })
    .join("");

  const rows = summary.items
    .map((r) => {
      const barW = Math.max(r.amount !== 0 ? 4 : 0, Math.round((Math.abs(r.amount) / summary.maxAbs) * 100));
      const neg = r.amount < 0;
      return `
        <li class="bd-row${neg ? " is-neg" : ""}">
          <div class="bd-icon">${icon(r.icon)}</div>
          <div class="bd-main">
            <div class="bd-line"><span class="bd-label">${escapeHtml(r.label)}</span><strong class="bd-amt">${money(r.amount)}</strong></div>
            <div class="bd-bar"><span style="width:${barW}%"></span></div>
            <p class="bd-note">${escapeHtml(r.note)}</p>
          </div>
        </li>
      `;
    })
    .join("");

  const adjustmentHtml =
    summary.delta !== 0
      ? `<div class="bd-adjust${summary.delta < 0 ? " is-neg" : ""}">
          <span>Thin-page / no-work multipliers &amp; $25 rounding</span>
          <strong>${summary.delta > 0 ? "+" : "−"}${money(Math.abs(summary.delta))}</strong>
        </div>`
      : "";

  return `
    <div class="panel breakdown-panel">
      <div class="panel-head">
        <div>
          <h3>${icon("layers")} Worth breakdown</h3>
          <p>Every line comes from the public HTML. Nothing random.</p>
        </div>
        <a class="text-link" href="${escapeHtml(safeHttpUrl(data.url))}" target="_blank" rel="noopener noreferrer">${escapeHtml(data.host)} ${icon("arrowUpRight")}</a>
      </div>
      <div class="bd-composition" role="img" aria-label="Positive value composition by category">${segments}</div>
      <ul class="bd-list">${rows}</ul>
      <div class="bd-totals">
        ${summary.delta !== 0 ? `<div class="bd-subtotal"><span>Line-item subtotal</span><strong>${money(summary.subtotal)}</strong></div>` : ""}
        ${adjustmentHtml}
        <div class="bd-final"><span>Final catalogued worth</span><strong>${money(data.worth)}</strong></div>
      </div>
    </div>
  `;
}

export function renderAwards(awards = []) {
  const earnedNames = new Set(awards);
  const earned = awards.map((name) => {
    const meta = awardCatalogEntry(name) || { icon: "award", flavor: "An earned badge on this page.", positive: true };
    return `
      <li class="award-item ${meta.positive ? "is-earned" : "is-thin"}">
        <span class="award-medal">${icon(meta.icon)}</span>
        <div><strong>${escapeHtml(name)}</strong><p>${escapeHtml(meta.flavor)}</p></div>
      </li>
    `;
  });

  const locked = AWARD_CATALOG.filter((a) => a.positive && !earnedNames.has(a.name));
  const lockedHtml = locked.length
    ? `<details class="locked-wrap">
        <summary><span>${icon("lock")} Awards still up for grabs</span><b>${locked.length}</b>${icon("chevronDown", "chev")}</summary>
        <ul class="locked-list">
          ${locked
            .map(
              (a) => `<li>
                <div class="locked-top">${icon(a.icon)}<strong>${escapeHtml(a.name)}</strong></div>
                <p>${escapeHtml(a.hint)}</p>
              </li>`
            )
            .join("")}
        </ul>
      </details>`
    : `<p class="all-awards-note">${icon("sparkles")} Clean sweep — every positive award unlocked.</p>`;

  return `
    <div class="panel awards-panel">
      <div class="panel-head">
        <div>
          <h3>${icon("award")} Badges &amp; badges-to-be</h3>
          <p>Awards never change your price. They do earn bragging rights.</p>
        </div>
      </div>
      ${earned.length ? `<ul class="award-list">${earned.join("")}</ul>` : `<p class="empty-note">No badges on this one yet — check what is up for grabs below.</p>`}
      ${lockedHtml}
    </div>
  `;
}

export function shareTextFor(data) {
  const tier = data.tier ? ` — ${data.tier} tier.` : ".";
  return `My portfolio is worth ${money(data.worth)} on FolioWorth${tier} That's ${data.compare?.percent ?? "?"}% of ${data.compare?.name || "Brittany Chiang"}. What's yours?`;
}

export function battleShareText(data) {
  const a = data.a;
  const b = data.b;
  if (data.winner === "draw") {
    return `${a.host} (${money(a.worth)}) and ${b.host} (${money(b.worth)}) just tied on FolioWorth. Think your portfolio breaks the tie?`;
  }
  const winner = data.winner === "a" ? a : b;
  const loser = data.winner === "a" ? b : a;
  return `${winner.host} (${money(winner.worth)}) just out-priced ${loser.host} (${money(loser.worth)}) on FolioWorth by ${money(data.gap)}. Can yours win?`;
}

export function shareUrlFor(rawUrl, origin) {
  const base = origin || "https://folioworth.pages.dev";
  const u = new URL(base);
  u.search = "";
  u.hash = "";
  u.pathname = "/";
  u.searchParams.set("url", rawUrl);
  return u.toString();
}
