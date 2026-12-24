import { icon } from "./icons.js";
import {
  AWARD_CATALOG,
  BENCHMARK_NAME,
  BENCHMARK_WORTH,
  FINISHES,
  avatarHtml,
  drawGuilloche,
  escapeHtml,
  money,
  normalizeFinish,
  paintEngravings,
  percentOfBenchmark,
  renderBadges,
  renderBreakdown,
  renderTag,
  safeHttpUrl,
  shareTextFor,
  shareUrlFor,
  battleShareText,
  tierInfo,
} from "./card.js";
import {
  copyCanvas,
  downloadCanvas,
  renderBattleCanvas,
  renderCardCanvas,
} from "./export-card.js";

const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
const SITE_ORIGIN = "https://folioworth.pages.dev";
const DEFAULT_SAMPLES = [
  { host: "brittanychiang.com", url: "https://brittanychiang.com", worth: 41925, tier: "Studio", compare: { percent: 100 } },
];

const els = {
  themeToggle: document.getElementById("theme-toggle"),
  headerCompare: document.getElementById("header-compare"),
  navRandom: document.getElementById("nav-random"),
  heroMount: document.getElementById("hero-card-mount"),
  heroStage: document.querySelector(".hero-stage"),
  finishLabel: document.getElementById("finish-label"),
  samplePrev: document.getElementById("sample-prev"),
  sampleNext: document.getElementById("sample-next"),
  sampleCount: document.getElementById("sample-count"),
  modeSwitch: document.querySelector(".mode-switch"),
  modeTabs: Array.from(document.querySelectorAll("[data-mode-btn]")),
  soloForm: document.getElementById("solo-panel"),
  battleForm: document.getElementById("battle-panel"),
  urlInput: document.getElementById("url"),
  scoreSubmit: document.getElementById("score-submit"),
  battleA: document.getElementById("battle-a"),
  battleB: document.getElementById("battle-b"),
  battleSubmit: document.getElementById("battle-submit"),
  lookupStatus: document.getElementById("lookup-status"),
  resultSection: document.getElementById("result-section"),
  resultContent: document.getElementById("result-content"),
  boardTotal: document.getElementById("board-total"),
  boardRandom: document.getElementById("board-random"),
  boardRefresh: document.getElementById("board-refresh"),
  podium: document.getElementById("podium"),
  boardList: document.getElementById("board-list"),
  boardStatus: document.getElementById("board-status"),
  boardMore: document.getElementById("board-more"),
  closingTitle: document.getElementById("closing-title"),
  closingSub: document.getElementById("closing-sub"),
  ctaSolo: document.getElementById("cta-solo"),
  ctaChallenge: document.getElementById("cta-challenge"),
  toastStack: document.getElementById("toast-stack"),
  fxCanvas: document.getElementById("fx-canvas"),
};

const state = {
  mode: "solo",
  finish: "cadmium",
  samples: [...DEFAULT_SAMPLES],
  sampleIndex: 0,
  sampleTimer: null,
  samplesPaused: false,
  boardRows: [],
  boardTotal: 0,
  boardExpanded: false,
  boardLoaded: false,
  latest: null,
  latestBattle: null,
  controller: null,
  requestSeq: 0,
  busy: false,
};

/* ---------------- Toasts ---------------- */

function showToast(message) {
  if (!els.toastStack) return;
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  els.toastStack.appendChild(toast);
  while (els.toastStack.children.length > 3) els.toastStack.firstElementChild.remove();
  requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add("is-in")));
  setTimeout(() => {
    toast.classList.remove("is-in");
    setTimeout(() => toast.remove(), 260);
  }, 2800);
}

/* ---------------- Theme & finishes ---------------- */

function applyTheme(theme) {
  const next = theme === "dark" ? "dark" : "light";
  const style = document.createElement("style");
  style.textContent = "*,*::before,*::after{transition:none !important}";
  document.head.appendChild(style);
  if (next === "dark") document.documentElement.dataset.theme = "dark";
  else delete document.documentElement.dataset.theme;
  requestAnimationFrame(() => requestAnimationFrame(() => style.remove()));
  els.themeToggle?.setAttribute("aria-label", next === "dark" ? "Switch to light theme" : "Switch to dark theme");
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", next === "dark" ? "#0C0C0B" : "#F4F2EC");
  try {
    localStorage.setItem("fw-theme", next);
  } catch {}
}

function applyFinishClass(card, finishId) {
  for (const f of FINISHES) card.classList.remove(`finish-${f.id}`);
  card.classList.add(`finish-${finishId}`);
}

function setFinish(id, { persist = true } = {}) {
  state.finish = normalizeFinish(id);
  document.querySelectorAll(".tag-card").forEach((card) => {
    applyFinishClass(card, state.finish);
    paintEngravings(card, state.finish);
  });
  document.querySelectorAll("[data-finish]").forEach((btn) => {
    const active = btn.dataset.finish === state.finish;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll(".material-label").forEach((label) => {
    label.textContent = FINISHES.find((f) => f.id === state.finish)?.label || "Cadmium";
  });
  if (persist) {
    try {
      localStorage.setItem("fw-finish", state.finish);
    } catch {}
  }
}

function finishSwatchesHtml() {
  return `
    <div class="material-group" role="group" aria-label="Card finish">
      <span class="finish-dots">
        ${FINISHES.map((f) => `<button type="button" class="swatch swatch-${f.id}${f.id === state.finish ? " is-active" : ""}" data-finish="${f.id}" aria-label="${f.label} finish" aria-pressed="${f.id === state.finish}"></button>`).join("")}
      </span>
      <span class="material-label">${escapeHtml(FINISHES.find((f) => f.id === state.finish)?.label || "Cadmium")}</span>
    </div>
  `;
}

/* ---------------- Modes & lookup status ---------------- */

function setMode(mode, { focus = false } = {}) {
  state.mode = mode === "battle" ? "battle" : "solo";
  if (els.modeSwitch) els.modeSwitch.dataset.mode = state.mode;
  els.modeTabs.forEach((tab) => {
    const active = tab.dataset.modeBtn === state.mode;
    tab.classList.toggle("is-active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  if (els.soloForm) els.soloForm.hidden = state.mode !== "solo";
  if (els.battleForm) els.battleForm.hidden = state.mode !== "battle";
  setLookupStatus("");
  if (focus) {
    setTimeout(() => (state.mode === "solo" ? els.urlInput : els.battleA)?.focus(), 120);
  }
}

function setLookupStatus(message, isError = false) {
  if (!els.lookupStatus) return;
  els.lookupStatus.textContent = message || "";
  els.lookupStatus.classList.toggle("is-error", Boolean(isError));
}

/* ---------------- Hero samples ---------------- */

function sampleToTagData(sample) {
  return {
    url: sample.url || `https://${sample.host}`,
    host: sample.host,
    worth: Number(sample.worth) || 0,
    tier: sample.tier || "Studio",
    rank: sample.rank || null,
    compare: sample.compare || { percent: percentOfBenchmark(sample.worth, sample) },
  };
}

function renderHeroSample(animate = false) {
  if (!els.heroMount || !state.samples.length) return;
  const count = state.samples.length;
  state.sampleIndex = ((state.sampleIndex % count) + count) % count;
  const sample = state.samples[state.sampleIndex];
  const mountCard = (data) => {
    els.heroMount.innerHTML = renderTag(data, state.finish, { className: "is-hero-tag" });
    paintEngravings(els.heroMount, state.finish);
    bindTiltCards(els.heroMount);
    if (els.sampleCount) els.sampleCount.textContent = `${state.sampleIndex + 1} / ${count}`;
  };
  if (animate && !reduceMotionQuery.matches) {
    els.heroMount.classList.add("is-fading");
    setTimeout(() => {
      mountCard(sampleToTagData(sample));
      requestAnimationFrame(() => els.heroMount.classList.remove("is-fading"));
    }, 180);
  } else {
    mountCard(sampleToTagData(sample));
  }
}

function stepSample(delta) {
  state.sampleIndex += delta;
  renderHeroSample(true);
}

function startSampleLoop() {
  if (state.sampleTimer) clearInterval(state.sampleTimer);
  state.sampleTimer = setInterval(() => {
    if (state.samplesPaused || document.hidden || reduceMotionQuery.matches || state.samples.length < 2) return;
    stepSample(1);
  }, 6800);
}

function updateSamplesFromBoard(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return;
  const featuredHosts = new Set(["brittanychiang.com", "leerob.com", "rauno.me", "paco.me"]);
  const featured = rows.filter((r) => featuredHosts.has(r.host));
  const picks = [...featured, ...rows.filter((r) => !featuredHosts.has(r.host))].slice(0, 5);
  if (!picks.length) return;
  const currentHost = state.samples[state.sampleIndex]?.host;
  state.samples = picks.map((row) => ({
    host: row.host,
    url: row.url || `https://${row.host}`,
    worth: row.worth,
    tier: row.tier,
    rank: row.rank,
  }));
  const nextIdx = state.samples.findIndex((s) => s.host === currentHost);
  state.sampleIndex = nextIdx >= 0 ? nextIdx : 0;
  renderHeroSample(false);
}

/* ---------------- Pointer tilt & engravings ---------------- */

const tiltState = new WeakMap();

function bindTiltCards(root = document) {
  const cards = [];
  if (root instanceof Element && root.matches("[data-tilt-card]")) cards.push(root);
  root.querySelectorAll?.("[data-tilt-card]").forEach((el) => cards.push(el));
  for (const card of cards) {
    if (card.dataset.tiltBound) continue;
    card.dataset.tiltBound = "1";
    tiltState.set(card, { rx: 0, ry: 0, trx: 0, try_: 0, vx: 0, vy: 0, raf: 0 });

    const tick = (s) => {
      const k = 220;
      const c = 24;
      const dt = 1 / 60;
      s.vx += (-k * (s.rx - s.trx) - c * s.vx) * dt;
      s.vy += (-k * (s.ry - s.try_) - c * s.vy) * dt;
      s.rx += s.vx * dt;
      s.ry += s.vy * dt;
      card.style.setProperty("--rx", `${s.rx.toFixed(2)}deg`);
      card.style.setProperty("--ry", `${s.ry.toFixed(2)}deg`);
      if (Math.abs(s.rx - s.trx) > 0.02 || Math.abs(s.ry - s.try_) > 0.02 || Math.abs(s.vx) > 0.02 || Math.abs(s.vy) > 0.02) {
        s.raf = requestAnimationFrame(() => tick(s));
      } else {
        s.rx = s.trx;
        s.ry = s.try_;
        card.style.setProperty("--rx", `${s.rx}deg`);
        card.style.setProperty("--ry", `${s.ry}deg`);
        s.raf = 0;
      }
    };
    const kick = (s) => {
      if (!s.raf) s.raf = requestAnimationFrame(() => tick(s));
    };

    card.addEventListener("pointermove", (e) => {
      if (!finePointerQuery.matches || reduceMotionQuery.matches) return;
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width - 0.5;
      const py = (e.clientY - r.top) / r.height - 0.5;
      const s = tiltState.get(card);
      s.trx = -py * 9;
      s.try_ = px * 11;
      kick(s);
    });
    card.addEventListener("pointerleave", () => {
      const s = tiltState.get(card);
      s.trx = 0;
      s.try_ = 0;
      kick(s);
    });
  }
}

function countUpTag(root) {
  const elsToCount = Array.from(root.querySelectorAll("[data-count-to]"));
  for (const el of elsToCount) {
    const target = Number(el.dataset.countTo) || 0;
    if (reduceMotionQuery.matches || target <= 0) {
      el.textContent = money(target);
      continue;
    }
    const duration = 1050;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      el.textContent = money(Math.round(target * eased));
      if (t < 1 && el.isConnected) requestAnimationFrame(step);
    };
    el.textContent = money(0);
    requestAnimationFrame(step);
  }
}

/* ---------------- Confetti (brand paper colors) ---------------- */

let fxRaf = 0;
function burstConfetti() {
  if (reduceMotionQuery.matches || !els.fxCanvas) return;
  const canvas = els.fxCanvas;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const colors = ["#FFD400", "#111111", "#FFD400", "#FFFFFF", "#E5B800"];
  const cx = window.innerWidth / 2;
  const cy = Math.min(window.innerHeight * 0.38, 340);
  const pieces = Array.from({ length: 84 }, () => {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.3;
    const speed = 7 + Math.random() * 11;
    return {
      x: cx + (Math.random() - 0.5) * 120,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: 6 + Math.random() * 7,
      h: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.28,
      color: colors[Math.floor(Math.random() * colors.length)],
      life: 0,
    };
  });

  if (fxRaf) cancelAnimationFrame(fxRaf);
  const start = performance.now();
  const draw = (now) => {
    const elapsed = now - start;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    let alive = 0;
    for (const p of pieces) {
      p.life += 1;
      p.vy += 0.32;
      p.vx *= 0.985;
      p.vy *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      if (p.y < window.innerHeight + 40 && elapsed < 2300) alive += 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, Math.min(1, 1 - (elapsed - 1500) / 800));
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (alive > 0 && elapsed < 2400) {
      fxRaf = requestAnimationFrame(draw);
    } else {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      fxRaf = 0;
    }
  };
  fxRaf = requestAnimationFrame(draw);
}

/* ---------------- Lookup & battle requests ---------------- */

const SCAN_STEPS = [
  "Fetching the homepage…",
  "Reading titles, links, and words…",
  "Checking domain and craft basics…",
  "Running the published formula…",
];

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function previewHost(raw) {
  try {
    const u = new URL(String(raw).includes("://") ? String(raw).trim() : `https://${String(raw).trim()}`);
    return u.hostname.replace(/^www\./, "") || String(raw).slice(0, 24);
  } catch {
    return String(raw || "portfolio").slice(0, 28);
  }
}

function beginScanCard(hostLabel) {
  const seq = state.requestSeq;
  els.resultSection.hidden = false;
  els.resultContent.innerHTML = `
    <div class="result-topbar">
      <button type="button" class="text-btn" data-action="cancel-scan">${icon("arrowLeft")} New search</button>
      <span class="topbar-note">Fetching &amp; reading HTML</span>
    </div>
    <div class="result-layout">
      <div class="result-tag-col">
        <div class="result-tag-wrap" id="scan-stage">
          ${renderTag({ host: hostLabel, worth: 0, tier: "Studio", compare: { percent: 0 } }, state.finish, { className: "is-scanning" })}
        </div>
      </div>
      <aside class="result-panel">
        <p class="panel-kicker">Appraising</p>
        <p class="scan-headline">Putting the page on the scale…</p>
        <p class="scan-note">Reading titles, links, and words from the raw HTML. Fixed weights, no AI judge.</p>
        <div class="scan-status">
          <span class="scan-pill"><span class="scan-dot" aria-hidden="true"></span><span id="scan-step-text">${SCAN_STEPS[0]}</span></span>
          <span id="scan-elapsed"></span>
        </div>
      </aside>
    </div>
  `;
  const stage = document.getElementById("scan-stage");
  const card = stage?.querySelector(".tag-card");
  card?.querySelectorAll(".tag-worth, .tag-tier, .tag-bench, .tag-head, .tag-foot").forEach((el) => {
    el.style.opacity = "0.35";
  });
  if (card) paintEngravings(card, state.finish);

  let idx = 0;
  const timer = setInterval(() => {
    if (seq !== state.requestSeq) {
      clearInterval(timer);
      return;
    }
    idx += 1;
    const textEl = document.getElementById("scan-step-text");
    const elapsedEl = document.getElementById("scan-elapsed");
    if (textEl) textEl.textContent = SCAN_STEPS[idx % SCAN_STEPS.length];
    if (idx >= 10 && elapsedEl) elapsedEl.textContent = "Large or slow hosts can take ~15s…";
  }, 900);

  els.scoreSubmit.disabled = true;
  els.battleSubmit.disabled = true;
  state.busy = true;
  return () => {
    clearInterval(timer);
    if (seq === state.requestSeq) {
      els.scoreSubmit.disabled = false;
      els.battleSubmit.disabled = false;
      state.busy = false;
    }
  };
}

function beginScanBattle() {
  const seq = state.requestSeq;
  els.resultSection.hidden = false;
  els.resultContent.innerHTML = `
    <div class="result-topbar">
      <button type="button" class="text-btn" data-action="cancel-scan">${icon("arrowLeft")} New battle</button>
      <span class="topbar-note">Solo rules, side by side</span>
    </div>
    <div class="battle-scan-grid">
      <div class="tag-card is-scanning finish-${state.finish}" style="aspect-ratio:1.905"><div class="tag-inner"></div><div class="tag-scanline"></div></div>
      <div class="tag-card is-scanning finish-${state.finish}" style="aspect-ratio:1.905"><div class="tag-inner"></div><div class="tag-scanline"></div></div>
    </div>
    <div class="scan-status">
      <span class="scan-pill"><span class="scan-dot" aria-hidden="true"></span><span id="scan-step-text">${SCAN_STEPS[0]}</span></span>
    </div>
  `;
  let idx = 0;
  const timer = setInterval(() => {
    if (seq !== state.requestSeq) {
      clearInterval(timer);
      return;
    }
    idx += 1;
    const textEl = document.getElementById("scan-step-text");
    if (textEl) textEl.textContent = SCAN_STEPS[idx % SCAN_STEPS.length];
  }, 950);
  els.scoreSubmit.disabled = true;
  els.battleSubmit.disabled = true;
  state.busy = true;
  return () => {
    clearInterval(timer);
    if (seq === state.requestSeq) {
      els.scoreSubmit.disabled = false;
      els.battleSubmit.disabled = false;
      state.busy = false;
    }
  };
}

async function appraise(rawValue, { push = true, scroll = true, instantScroll = false } = {}) {
  const value = String(rawValue || "").trim();
  if (!value) {
    setLookupStatus("Paste a portfolio URL first.", true);
    els.urlInput?.focus();
    return;
  }
  if (/\s/.test(value)) {
    setLookupStatus("That looks like a search phrase. Enter a website address like brittanychiang.com.", true);
    return;
  }

  setMode("solo");
  els.urlInput.value = value;
  setLookupStatus("");

  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  const seq = ++state.requestSeq;
  const endScan = beginScanCard(previewHost(value));
  const minDelay = reduceMotionQuery.matches ? 0 : sleep(1150);

  if (scroll) scrollToResult(instantScroll);

  try {
    const fetchPromise = (async () => {
      const res = await fetch(`/api/score?url=${encodeURIComponent(value)}`, { signal: controller.signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) throw new Error(data.error || "Could not score that URL.");
      return data;
    })();
    const [data] = await Promise.all([fetchPromise, minDelay]);
    if (seq !== state.requestSeq) return;
    endScan();

    state.latest = data;
    state.latestBattle = null;
    els.resultContent.innerHTML = renderResultHtml(data);
    const card = els.resultContent.querySelector(".tag-card");
    if (card) {
      paintEngravings(card, state.finish);
      bindTiltCards(els.resultContent);
    }
    countUpTag(els.resultContent);
    els.resultSection.hidden = false;
    els.resultSection.removeAttribute("hidden");
    if (scroll) scrollToResult(instantScroll);
    syncSoloUrl(data.url || value, push);

    if (data.worth >= BENCHMARK_WORTH) burstConfetti();
    loadBoard({ silent: true, force: true }).then(() => {
      const row = state.boardRows.find((r) => r.host === data.host);
      if (row && state.latest === data && card && row.rank) {
        let rankEl = card.querySelector(".tag-rank");
        if (!rankEl) {
          rankEl = document.createElement("span");
          rankEl.className = "tag-rank";
          card.querySelector(".tag-head")?.appendChild(rankEl);
        }
        rankEl.textContent = `#${row.rank}`;
        data.rank = row.rank;
        const rankStat = document.getElementById("result-rank");
        if (rankStat) rankStat.textContent = `#${row.rank}`;
      }
    }).catch(() => {});
  } catch (error) {
    if (error?.name === "AbortError" || seq !== state.requestSeq) return;
    endScan();
    els.resultSection.hidden = true;
    state.latest = null;
    setLookupStatus(error?.message || "Could not reach that site. Check the URL and try again.", true);
    if (scroll) {
      document.getElementById("calculator")?.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth", block: "start" });
    }
  }
}

function scrollToResult(instant = false) {
  const top = els.resultSection.getBoundingClientRect().top + window.scrollY - 76;
  window.scrollTo({ top: Math.max(0, top), behavior: instant || reduceMotionQuery.matches ? "auto" : "smooth" });
}

function syncSoloUrl(url, push) {
  const target = `/?url=${encodeURIComponent(url)}`;
  if (window.location.pathname + window.location.search === target) return;
  try {
    if (push) history.pushState({ url }, "", target);
    else history.replaceState({ url }, "", target);
  } catch {}
}

function syncBattleUrl(urlA, urlB, push) {
  const target = `/?a=${encodeURIComponent(urlA)}&b=${encodeURIComponent(urlB)}`;
  try {
    if (push) history.pushState({}, "", target);
    else history.replaceState({}, "", target);
  } catch {}
}

async function runBattle(rawA, rawB, { push = true, scroll = true, instantScroll = false } = {}) {
  const a = String(rawA || "").trim();
  const b = String(rawB || "").trim();
  if (!a || !b) {
    setLookupStatus("Enter two portfolio URLs to compare.", true);
    return;
  }
  setMode("battle");
  els.battleA.value = a;
  els.battleB.value = b;
  setLookupStatus("");

  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  const seq = ++state.requestSeq;
  const endScan = beginScanBattle();
  const minDelay = reduceMotionQuery.matches ? 0 : sleep(1250);

  if (scroll) scrollToResult(instantScroll);

  try {
    const fetchPromise = (async () => {
      const res = await fetch(`/api/battle?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`, { signal: controller.signal });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.error) throw new Error(data.error || "Could not run that battle.");
      return data;
    })();
    const [data] = await Promise.all([fetchPromise, minDelay]);
    if (seq !== state.requestSeq) return;
    endScan();

    state.latestBattle = data;
    state.latest = null;
    els.resultContent.innerHTML = renderBattleHtml(data);
    paintEngravings(els.resultContent, state.finish);
    bindTiltCards(els.resultContent);
    els.resultSection.hidden = false;
    if (scroll) scrollToResult(instantScroll);
    syncBattleUrl(data.a?.url || a, data.b?.url || b, push);
    if (data.winner !== "draw") burstConfetti();
    loadBoard({ silent: true, force: true });
  } catch (error) {
    if (error?.name === "AbortError" || seq !== state.requestSeq) return;
    endScan();
    els.resultSection.hidden = true;
    setLookupStatus(error?.message || "Could not run that battle. Check both URLs and try again.", true);
  }
}

function cancelActiveScan() {
  state.requestSeq += 1;
  state.controller?.abort();
  state.busy = false;
  els.scoreSubmit.disabled = false;
  els.battleSubmit.disabled = false;
  els.resultSection.hidden = true;
  state.latest = null;
  state.latestBattle = null;
  setLookupStatus("");
  try {
    history.replaceState({}, "", "/");
  } catch {}
  document.getElementById("calculator")?.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth" });
  setTimeout(() => (state.mode === "solo" ? els.urlInput : els.battleA)?.focus(), 300);
}

/* ---------------- Result & battle views ---------------- */

function renderResultHtml(data) {
  const url = safeHttpUrl(data.url || `https://${data.host}`);
  const percent = percentOfBenchmark(data.worth, data);
  return `
    <div class="result-topbar">
      <button type="button" class="text-btn" data-action="new-search">${icon("arrowLeft")} New search</button>
      <a class="text-btn" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">Open site ${icon("arrowUpRight")}</a>
    </div>

    <div class="result-layout">
      <div class="result-tag-col">
        <div class="result-tag-wrap">
          ${renderTag(data, state.finish)}
        </div>
        <div class="result-under">
          ${finishSwatchesHtml()}
          <span class="result-under-note">Tap a finish to re-skin the card</span>
        </div>
      </div>

      <aside class="result-panel" aria-label="Appraisal summary">
        <p class="panel-kicker">Appraisal summary</p>
        <div class="result-stats">
          <button type="button" class="rstat rstat-btn" data-action="go-rank" aria-label="See this portfolio on the leaderboard">
            <span class="rstat-k">Board rank</span>
            <span class="rstat-v" id="result-rank">${data.rank ? `#${data.rank}` : "—"}</span>
            <span class="rstat-note">See where it lands →</span>
          </button>
          <div class="rstat">
            <span class="rstat-k">vs. benchmark</span>
            <span class="rstat-v">${percent}%</span>
            <span class="rstat-note">${money(BENCHMARK_WORTH)} · ${escapeHtml(BENCHMARK_NAME)}</span>
          </div>
        </div>

        <div class="result-share">
          <button type="button" class="btn btn-accent share-primary" data-action="share-x">Share on X ${icon("arrowUpRight")}</button>
          <div class="share-grid">
            <button type="button" class="btn btn-outline" data-action="save-png">${icon("download")} Download tag</button>
            <button type="button" class="btn btn-outline" data-action="copy-image">${icon("copy")} Copy image</button>
            <button type="button" class="btn btn-outline" data-action="copy-link">${icon("link")} Copy link</button>
          </div>
        </div>

        <div class="result-secondary">
          <button type="button" class="text-btn" data-action="challenge">${icon("swords")} Challenge a friend</button>
          <button type="button" class="text-btn" data-action="compare-with">Compare with someone →</button>
        </div>
      </aside>
    </div>

    <div class="result-details">
      ${renderBreakdown(data)}
      ${renderBadges(data.awards || [])}
    </div>

    <div class="try-again-block">
      <h3>Try another portfolio</h3>
      <form class="lookup-bar" id="result-retry-form" autocomplete="off">
        ${icon("link", "bar-icon")}
        <input type="text" inputmode="url" placeholder="Paste another URL" aria-label="Another portfolio URL" id="result-retry-input">
        <button type="submit" class="btn btn-accent lookup-submit">Calculate</button>
      </form>
    </div>
  `;
}

function renderBattleHtml(battle) {
  const a = battle.a || {};
  const b = battle.b || {};
  const winnerSide = battle.winner;
  let titleHtml = `It’s a <em class="serif">dead heat.</em>`;
  let sub = `Both portfolios land on ${money(a.worth || 0)}.`;
  if (winnerSide === "a" || winnerSide === "b") {
    const w = winnerSide === "a" ? a : b;
    const l = winnerSide === "a" ? b : a;
    titleHtml = `<em class="serif">${escapeHtml(w.host || "Winner")}</em> takes it.`;
    sub = `${money(w.worth)} against ${money(l.worth)} — a margin of ${money(battle.gap || Math.abs(w.worth - l.worth))}.`;
  }
  const side = (item, key) => {
    const isWinner = winnerSide === key;
    const flag = winnerSide === "draw" ? "Draw" : isWinner ? "Winner" : "Runner-up";
    return `
      <div class="battle-side ${isWinner ? "is-winner" : ""}">
        <div class="battle-side-head">
          <strong>${escapeHtml(item.host || key.toUpperCase())}</strong>
          <span class="battle-flag">${flag}</span>
        </div>
        ${renderTag(item, state.finish)}
        ${renderBreakdown(item)}
      </div>
    `;
  };

  return `
    <div class="result-topbar">
      <button type="button" class="text-btn" data-action="new-search">${icon("arrowLeft")} New battle</button>
      <span class="topbar-note">Solo rules, side by side</span>
    </div>
    <div class="battle-verdict">
      <p class="panel-kicker">Battle result</p>
      <h2>${titleHtml}</h2>
      <p>${escapeHtml(sub)}</p>
    </div>
    <div class="battle-tags">
      ${side(a, "a")}
      ${side(b, "b")}
    </div>
    <div class="result-actions battle-actions">
      <button type="button" class="btn btn-accent" data-action="battle-share-x">Share on X ${icon("arrowUpRight")}</button>
      <button type="button" class="btn btn-outline" data-action="battle-save-png">${icon("download")} Save battle image</button>
      <button type="button" class="btn btn-outline" data-action="battle-copy-link">${icon("link")} Copy link</button>
      <button type="button" class="btn btn-outline" data-action="compare-with">New battle</button>
    </div>
  `;
}

/* ---------------- Sharing & export actions ---------------- */

function openTweet(text, url) {
  const params = new URLSearchParams({ text, url });
  window.open(`https://x.com/intent/tweet?${params.toString()}`, "_blank", "noopener,noreferrer");
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {}
  }
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:-9999px;opacity:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

async function handleAction(action) {
  if (action === "cancel-scan") {
    cancelActiveScan();
    return;
  }
  if (action === "new-search") {
    document.getElementById("calculator")?.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth" });
    setTimeout(() => (state.mode === "solo" ? els.urlInput : els.battleA)?.focus(), 280);
    return;
  }

  if (action === "compare-with") {
    const seed = state.latest?.host ? state.latest.host : state.latestBattle?.a?.host || "";
    setMode("battle", { focus: false });
    els.battleA.value = seed;
    els.battleB.value = "";
    document.getElementById("calculator")?.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth" });
    setTimeout(() => els.battleB?.focus(), 350);
    return;
  }

  if (action === "go-rank") {
    const rank = state.latest?.rank;
    if (!rank) {
      showToast("This entry is not on the public board yet.");
      return;
    }
    goToRank(rank);
    return;
  }

  if (action.startsWith("battle-")) {
    const battle = state.latestBattle;
    if (!battle) return;
    const bUrl = `${SITE_ORIGIN}/?a=${encodeURIComponent(battle.a?.url || "")}&b=${encodeURIComponent(battle.b?.url || "")}`;
    try {
      await document.fonts.ready;
      if (action === "battle-share-x") {
        openTweet(battleShareText(battle), bUrl);
      } else if (action === "battle-save-png") {
        await downloadCanvas(renderBattleCanvas(battle, state.finish), "folioworth-battle.png");
        showToast("Saved battle image");
      } else if (action === "battle-copy-link") {
        const ok = await copyText(bUrl);
        showToast(ok ? "Battle link copied" : "Could not copy link");
      }
    } catch (e) {
      showToast(e?.message || "Could not create that image");
    }
    return;
  }

  const data = state.latest;
  if (!data) return;
  const linkUrl = shareUrlFor(data);

  try {
    if (action === "share-x") {
      openTweet(shareTextFor(data), linkUrl);
      return;
    }
    if (action === "save-png") {
      await document.fonts.ready;
      await downloadCanvas(renderCardCanvas(data, state.finish), `folioworth-${data.host}.png`);
      showToast("Saved your tag as PNG");
      return;
    }
    if (action === "copy-image") {
      await document.fonts.ready;
      try {
        await copyCanvas(renderCardCanvas(data, state.finish));
        showToast("Copied card image to clipboard");
      } catch {
        await downloadCanvas(renderCardCanvas(data, state.finish), `folioworth-${data.host}.png`);
        showToast("Clipboard blocked images, so I downloaded the PNG instead");
      }
      return;
    }
    if (action === "copy-link") {
      const ok = await copyText(linkUrl);
      showToast(ok ? "Link copied" : "Copy failed — copy the address bar URL");
      return;
    }
    if (action === "challenge") {
      const text = `Can your portfolio beat mine? Mine is worth ${money(data.worth)} on FolioWorth (${tierInfo(data.tier).name} tier). Try to beat it:`;
      const ok = await copyText(`${text} ${linkUrl}`);
      showToast(ok ? "Challenge copied — paste it to a friend" : "Could not copy challenge text");
    }
  } catch (e) {
    showToast(e?.message || "That action did not complete.");
  }
}

/* ---------------- Leaderboard ---------------- */

function boardRowUrl(row) {
  return row.url || `https://${row.host}`;
}

function renderPodium(rows) {
  if (!els.podium) return;
  if (!rows.length) {
    els.podium.innerHTML = `<p class="board-status" style="grid-column:1/-1;padding:28px 0">No sites ranked yet. Value a portfolio above to take #1.</p>`;
    return;
  }
  const item = (row, place) => {
    if (!row) return `<div class="podium-item"></div>`;
    const percent = percentOfBenchmark(row.worth, row);
    const tier = tierInfo(row.tier).name;
    const crown = place === 1
      ? `<svg class="podium-crown" viewBox="0 0 24 24" aria-hidden="true"><path d="m3 7 4.5 4L12 5l4.5 6L21 7l-2 11H5L3 7Z" fill="#111110" stroke="#111110" stroke-width="1.4" stroke-linejoin="round"/></svg>`
      : "";
    return `
      <div class="podium-item podium-${place}" data-rank="${row.rank ?? place}">
        <button type="button" class="podium-card" data-appraise-url="${escapeHtml(boardRowUrl(row))}" aria-label="Value ${escapeHtml(row.host)}, ranked ${place}">
          <span class="podium-topline">
            <span class="podium-rank">${String(place).padStart(2, "0")}</span>
            ${crown}
            <svg class="podium-go ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg>
          </span>
          <span class="podium-worth">${money(row.worth)}</span>
          <span class="podium-site">
            ${avatarHtml(row.host, "podium-ava")}
            <span class="podium-id">
              <span class="podium-host" title="${escapeHtml(row.host)}">${escapeHtml(row.host)}</span>
              <span class="podium-tier">${escapeHtml(tier)}</span>
            </span>
          </span>
          <span class="podium-bench">${percent}% of benchmark</span>
        </button>
      </div>
    `;
  };
  els.podium.innerHTML = item(rows[0], 1) + item(rows[1], 2) + item(rows[2], 3);
}

function renderBoardRows(rows) {
  if (!els.boardList) return;
  const rest = rows.slice(3);
  const visible = state.boardExpanded ? rest : rest.slice(0, 7);
  els.boardList.innerHTML = visible
    .map((row) => `
      <li class="board-row" data-rank="${row.rank}" data-host="${escapeHtml(row.host)}">
        <span class="b-rank">${String(row.rank).padStart(2, "0")}</span>
        <div class="b-site">
          ${avatarHtml(row.host, "b-ava")}
          <button type="button" class="b-host-link" data-appraise-url="${escapeHtml(boardRowUrl(row))}">${escapeHtml(row.host)}</button>
        </div>
        <span class="b-tier">${escapeHtml(tierInfo(row.tier).name)}</span>
        <div class="b-right">
          <span class="b-worth">${money(row.worth)}</span>
          <a class="b-open" href="${escapeHtml(safeHttpUrl(boardRowUrl(row)))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(row.host)}">${icon("arrowUpRight")}</a>
        </div>
      </li>
    `)
    .join("");

  if (els.boardMore) {
    const labelCount = state.boardTotal > rows.length ? rows.length : state.boardTotal || rows.length;
    els.boardMore.hidden = rows.length <= 10;
    els.boardMore.textContent = state.boardExpanded ? "Show top 10" : `Show full leaderboard (${labelCount})`;
  }
}

let lastBoardFetch = 0;
async function loadBoard({ silent = false, force = false } = {}) {
  if (!force && state.boardLoaded && Date.now() - lastBoardFetch < 15000) return;
  if (!silent) {
    els.boardStatus.textContent = "";
  }
  try {
    const res = await fetch("/api/leaderboard?limit=1000");
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(data.error || "Could not load the board.");
    const rows = Array.isArray(data.rows) ? data.rows : [];
    state.boardRows = rows;
    state.boardTotal = Number(data.total ?? rows.length) || rows.length;
    lastBoardFetch = Date.now();

    renderPodium(rows);
    renderBoardRows(rows);
    state.boardLoaded = true;

    els.boardTotal.textContent = state.boardTotal
      ? `${state.boardTotal} ${state.boardTotal === 1 ? "portfolio" : "portfolios"} on the board`
      : "Live leaderboard";

    if (!rows.length) {
      els.boardStatus.textContent = data.message || "Appraise a portfolio to open the board.";
    } else {
      els.boardStatus.textContent = "";
    }

    const top = rows[0];
    if (top && top.worth > BENCHMARK_WORTH) {
      els.closingTitle.innerHTML = `Think you can beat <em class="serif">${money(top.worth)}?</em>`;
      els.closingSub.textContent = `That's ${top.host}, currently #1 on FolioWorth. Put your portfolio on the scale and find out where it lands.`;
    } else {
      els.closingTitle.innerHTML = `Think you can beat <em class="serif">${money(BENCHMARK_WORTH)}?</em>`;
      els.closingSub.textContent = `Brittany Chiang’s portfolio sets the pace. Put yours on the scale and find out where it lands.`;
    }

    updateSamplesFromBoard(rows);
  } catch (error) {
    console.warn("Leaderboard load failed:", error);
    if (!silent || !state.boardLoaded) {
      els.boardStatus.textContent = "Could not load the leaderboard right now. Use Refresh above to retry.";
      els.boardTotal.textContent = "Leaderboard unavailable";
    }
  }
}

function goToRank(rank) {
  if (rank > 10 && !state.boardExpanded) {
    state.boardExpanded = true;
    renderBoardRows(state.boardRows);
  }
  document.getElementById("leaderboard")?.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth", block: "start" });
  setTimeout(() => {
    const target = rank <= 3
      ? els.podium.querySelector(`.podium-item[data-rank="${rank}"] .podium-card`)
      : els.boardList.querySelector(`.board-row[data-rank="${rank}"]`);
    if (!target) return;
    target.classList.add("is-highlighted");
    setTimeout(() => target.classList.remove("is-highlighted"), 2600);
  }, reduceMotionQuery.matches ? 50 : 520);
}

async function pickRandomFromBoard() {
  if (!state.boardLoaded || !state.boardRows.length) {
    showToast("Loading the board — one moment…");
    await loadBoard({ force: true });
  }
  if (!state.boardRows.length) {
    showToast("No sites on the board yet. Value one first!");
    return;
  }
  const pool = state.boardRows.filter((r) => r.host !== state.latest?.host);
  const list = pool.length ? pool : state.boardRows;
  const pick = list[Math.floor(Math.random() * list.length)];
  setMode("solo");
  els.urlInput.value = boardRowUrl(pick);
  await appraise(boardRowUrl(pick));
}

/* ---------------- Location / deep links ---------------- */

function handleLocation({ initial = false } = {}) {
  const params = new URLSearchParams(window.location.search);
  const url = params.get("url");
  const a = params.get("a");
  const b = params.get("b");
  if (url) {
    appraise(url, { push: false, scroll: true, instantScroll: initial });
  } else if (a && b) {
    runBattle(a, b, { push: false, scroll: true, instantScroll: initial });
  } else if (!initial) {
    cancelActiveScan();
  }
}

/* ---------------- Init ---------------- */

function initReveal() {
  const targets = Array.from(document.querySelectorAll("[data-reveal]"));
  if (!targets.length) return;
  if (reduceMotionQuery.matches || !("IntersectionObserver" in window)) {
    targets.forEach((el) => el.classList.add("is-revealed"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-revealed");
        io.unobserve(entry.target);
      }
    },
    { rootMargin: "0px 0px -4% 0px", threshold: 0.04 }
  );
  targets.forEach((el) => io.observe(el));
}

function paintClosingEngrave() {
  const canvas = document.getElementById("closing-engrave");
  if (!canvas || typeof canvas.getContext !== "function") return;
  const size = 640;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, size, size);
  drawGuilloche(ctx, "folioworth-index", size / 2, size / 2, size * 0.455, "rgba(17, 17, 17, 0.2)", size * 0.0032);
}

function init() {
  let initialFinish = document.documentElement.dataset.initialFinish || "cadmium";
  try {
    initialFinish = localStorage.getItem("fw-finish") || initialFinish;
  } catch {}
  state.finish = normalizeFinish(initialFinish);
  applyFinishClass(els.heroMount.querySelector(".tag-card") || document.createElement("div"), state.finish);
  setFinish(state.finish, { persist: false });
  paintEngravings(document, state.finish);
  paintClosingEngrave();
  initReveal();
  bindTiltCards(document);

  try {
    const savedTheme = localStorage.getItem("fw-theme");
    if (savedTheme === "dark" || savedTheme === "light") applyTheme(savedTheme);
  } catch {}

  setMode("solo");
  startSampleLoop();

  document.querySelector(".brand")?.addEventListener("click", (e) => {
    e.preventDefault();
    state.requestSeq += 1;
    state.controller?.abort();
    els.resultSection.hidden = true;
    state.latest = null;
    state.latestBattle = null;
    history.pushState({}, "", "/");
    window.scrollTo({ top: 0, behavior: reduceMotionQuery.matches ? "auto" : "smooth" });
  });

  els.themeToggle?.addEventListener("click", () => {
    const isDark = document.documentElement.dataset.theme === "dark";
    applyTheme(isDark ? "light" : "dark");
  });

  const goBattle = () => {
    setMode("battle", { focus: true });
    document.getElementById("calculator")?.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth" });
  };
  els.headerCompare?.addEventListener("click", goBattle);
  els.ctaChallenge?.addEventListener("click", goBattle);

  els.modeTabs.forEach((tab) => {
    tab.addEventListener("click", () => setMode(tab.dataset.modeBtn, { focus: false }));
  });
  els.modeSwitch?.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const next = state.mode === "solo" ? "battle" : "solo";
      setMode(next);
      els.modeTabs.find((t) => t.dataset.modeBtn === next)?.focus();
    }
  });

  els.soloForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    appraise(els.urlInput.value);
  });
  els.battleForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    runBattle(els.battleA.value, els.battleB.value);
  });

  els.samplePrev?.addEventListener("click", () => stepSample(-1));
  els.sampleNext?.addEventListener("click", () => stepSample(1));
  if (els.heroStage) {
    els.heroStage.addEventListener("pointerenter", () => (state.samplesPaused = true));
    els.heroStage.addEventListener("pointerleave", () => (state.samplesPaused = false));
    els.heroStage.addEventListener("focusin", () => (state.samplesPaused = true));
    els.heroStage.addEventListener("focusout", () => (state.samplesPaused = false));
  }

  els.boardRefresh?.addEventListener("click", () => {
    showToast("Refreshing the board…");
    loadBoard({ force: true, silent: false });
  });
  els.boardRandom?.addEventListener("click", pickRandomFromBoard);
  els.navRandom?.addEventListener("click", pickRandomFromBoard);
  els.boardMore?.addEventListener("click", () => {
    state.boardExpanded = !state.boardExpanded;
    renderBoardRows(state.boardRows);
  });

  els.ctaSolo?.addEventListener("click", () => {
    setMode("solo");
    document.getElementById("calculator")?.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth" });
    setTimeout(() => els.urlInput?.focus(), 350);
  });

  // Exclusive FAQ accordion + subtle open animation
  document.querySelectorAll(".faq-list details").forEach((details) => {
    details.addEventListener("toggle", () => {
      if (!details.open) return;
      document.querySelectorAll(".faq-list details").forEach((other) => {
        if (other !== details && other.open) other.open = false;
      });
      const body = details.querySelector(".faq-body");
      if (body && !reduceMotionQuery.matches) {
        body.animate(
          [{ opacity: 0, transform: "translateY(-5px)" }, { opacity: 1, transform: "translateY(0)" }],
          { duration: 220, easing: "cubic-bezier(0.23, 1, 0.32, 1)" }
        );
      }
    });
  });

  // Delegated clicks
  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;

    const finishBtn = e.target.closest("[data-finish]");
    if (finishBtn) {
      setFinish(finishBtn.dataset.finish);
      return;
    }

    const actionBtn = e.target.closest("[data-action]");
    if (actionBtn) {
      handleAction(actionBtn.dataset.action);
      return;
    }

    const tryBtn = e.target.closest("[data-try-url]");
    if (tryBtn) {
      const targetUrl = tryBtn.dataset.tryUrl;
      setMode("solo");
      els.urlInput.value = targetUrl;
      appraise(targetUrl);
      return;
    }

    const appraiseBtn = e.target.closest("[data-appraise-url]");
    if (appraiseBtn) {
      const targetUrl = appraiseBtn.dataset.appraiseUrl;
      setMode("solo");
      els.urlInput.value = targetUrl;
      appraise(targetUrl);
    }
  });

  // Result retry form (delegated submit)
  document.addEventListener("submit", (e) => {
    if (e.target?.id === "result-retry-form") {
      e.preventDefault();
      const val = document.getElementById("result-retry-input")?.value || "";
      els.urlInput.value = val;
      appraise(val);
    }
  });

  // Broken external favicon images reveal monogram underneath
  document.addEventListener(
    "error",
    (e) => {
      if (e.target instanceof HTMLImageElement) e.target.remove();
    },
    true
  );

  window.addEventListener("popstate", () => {
    // In-page anchor jumps (#leaderboard, #formula, skip link) fire popstate too.
    // Let the browser handle them; only restore app state on real query changes.
    if (location.hash) return;
    handleLocation({ initial: false });
  });

  loadBoard({ silent: true });
  handleLocation({ initial: true });
}

init();
