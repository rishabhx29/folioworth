import { icon } from "./icons.js";
import {
  FINISHES,
  isFinish,
  money,
  escapeHtml,
  safeHttpUrl,
  tierInfo,
  renderCard,
  renderBreakdown,
  renderAwards,
  shareTextFor,
  battleShareText,
  shareUrlFor,
  avatarHtml,
} from "./card.js";
import { renderCardCanvas, renderBattleCanvas, downloadCanvas, copyCanvas } from "./export-card.js";

const BENCHMARK_WORTH = 41925;
const FEATURED_ORDER = [
  "https://brittanychiang.com",
  "https://leerob.com",
  "https://rauno.me",
  "https://paco.me",
];

const reduceMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
const finePointerQuery = window.matchMedia("(hover: hover) and (pointer: fine)");

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const els = {
  scoreForm: $("#score-form"),
  urlInput: $("#url"),
  scoreSubmit: $("#score-submit"),
  battleForm: $("#battle-form"),
  battleA: $("#battle-a"),
  battleB: $("#battle-b"),
  battleSubmit: $(".battle-submit-btn"),
  modeSwitch: $(".mode-switch"),
  soloPanel: $("#solo-panel"),
  battlePanel: $("#battle-panel"),
  lookupStatus: $("#lookup-status"),
  resultSection: $("#result-section"),
  resultContent: $("#result-content"),
  heroMount: $("#hero-card-mount"),
  heroStage: $(".hero-stage"),
  heroTilt: $("#hero-card-tilt"),
  finishLabel: $("#finish-label"),
  samplePrev: $("#sample-prev"),
  sampleNext: $("#sample-next"),
  sampleCount: $("#sample-count"),
  podium: $("#podium"),
  boardList: $("#board-list"),
  boardStatus: $("#board-status"),
  boardMore: $("#board-more"),
  themeToggle: $("#theme-toggle"),
  fxCanvas: $("#fx-canvas"),
  toastStack: $("#toast-stack"),
};

const state = {
  mode: "solo",
  theme: document.documentElement.dataset.theme === "dark" ? "dark" : "light",
  finish: isFinish(localStorage.getItem("fw-finish")) ? localStorage.getItem("fw-finish") : (isFinish(document.documentElement.dataset.finish) ? document.documentElement.dataset.finish : "link"),
  samples: [
    {
      host: "brittanychiang.com",
      url: "https://brittanychiang.com",
      worth: BENCHMARK_WORTH,
      tier: "Studio",
      rank: null,
      compare: { name: "Brittany Chiang", percent: 100 },
    },
  ],
  sampleIndex: 0,
  samplesPaused: false,
  sampleTimer: null,
  boardRows: [],
  boardTotal: 0,
  boardExpanded: false,
  boardLoaded: false,
  latest: null,
  latestBattle: null,
  controller: null,
  requestSeq: 0,
  scanTimer: null,
  busy: false,
};

function percentOf(worth) {
  return Math.max(0.1, Math.round((Number(worth) / BENCHMARK_WORTH) * 1000) / 10);
}

function xLogoSvg() {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`;
}

/* ---------------- Toasts ---------------- */

function showToast(message, type = "info") {
  const toast = document.createElement("div");
  toast.className = `toast${type === "error" ? " is-error" : ""}`;
  toast.setAttribute("role", "status");
  toast.innerHTML = `${icon(type === "error" ? "alert" : type === "success" ? "check" : "sparkles")}<span>${escapeHtml(message)}</span>`;
  els.toastStack.appendChild(toast);

  while (els.toastStack.children.length > 3) {
    els.toastStack.firstElementChild.remove();
  }

  let timer;
  const start = () => {
    clearTimeout(timer);
    timer = setTimeout(dismiss, 3200);
  };
  function dismiss() {
    clearTimeout(timer);
    toast.classList.add("is-leaving");
    setTimeout(() => toast.remove(), 280);
  }
  toast.addEventListener("pointerenter", () => clearTimeout(timer));
  toast.addEventListener("pointerleave", start);
  start();
}

/* ---------------- Theme & finish ---------------- */

function applyTheme(theme) {
  state.theme = theme === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = state.theme;
  try {
    localStorage.setItem("fw-theme", state.theme);
  } catch {}
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute("content", state.theme === "dark" ? "#080C1A" : "#F5F7FF");
  els.themeToggle.setAttribute("aria-label", state.theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
}

function finishDotsHtml() {
  return FINISHES.map(
    (f) => `<button type="button" class="finish-dot${state.finish === f.id ? " is-active" : ""}" data-finish="${f.id}" aria-label="${f.name} finish" aria-pressed="${state.finish === f.id}" title="${f.name}"></button>`
  ).join("");
}

function syncFinishUI() {
  const meta = FINISHES.find((f) => f.id === state.finish) || FINISHES[0];
  if (els.finishLabel) els.finishLabel.textContent = meta.name;
  $$(".finish-dot[data-finish]").forEach((dot) => {
    const active = dot.dataset.finish === state.finish;
    dot.classList.toggle("is-active", active);
    dot.setAttribute("aria-pressed", String(active));
  });
}

function setFinish(finish) {
  if (!isFinish(finish)) return;
  state.finish = finish;
  try {
    localStorage.setItem("fw-finish", finish);
  } catch {}
  document.documentElement.dataset.finish = finish;
  syncFinishUI();

  renderHeroSample(false);
  $$(".fw-card").forEach((card) => {
    card.classList.remove("finish-link", "finish-ink", "finish-holo", "finish-paper");
    card.classList.add(`finish-${finish}`);
  });
}

function mountFinishDots() {
  $$("[data-finish-dots]").forEach((wrap) => {
    wrap.innerHTML = finishDotsHtml();
  });
  syncFinishUI();
}

/* ---------------- Mode switch ---------------- */

function setMode(mode) {
  state.mode = mode === "battle" ? "battle" : "solo";
  els.modeSwitch.dataset.mode = state.mode;
  $$(".mode-tab", els.modeSwitch).forEach((btn) => {
    const active = btn.dataset.modeBtn === state.mode;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  els.soloPanel.hidden = state.mode !== "solo";
  els.battlePanel.hidden = state.mode !== "battle";
  setLookupStatus("");
}

function setLookupStatus(message, isError = false) {
  els.lookupStatus.textContent = message || "";
  els.lookupStatus.classList.toggle("error", Boolean(isError));
}

/* ---------------- Hero sample carousel ---------------- */

function renderHeroSample(animate = false) {
  if (!els.heroMount) return;
  const samples = state.samples;
  state.sampleIndex = Math.max(0, Math.min(state.sampleIndex, samples.length - 1));
  const sample = samples[state.sampleIndex];
  if (!sample) return;
  els.heroMount.innerHTML = renderCard(sample, { finish: state.finish, stamp: false });
  if (animate) {
    const card = $(".fw-card", els.heroMount);
    if (card) card.classList.add("card-enter");
  }
  if (els.sampleCount) els.sampleCount.textContent = `${state.sampleIndex + 1} / ${samples.length}`;
  if (els.samplePrev) els.samplePrev.disabled = samples.length < 2;
  if (els.sampleNext) els.sampleNext.disabled = samples.length < 2;
}

function stepSample(delta) {
  if (state.samples.length < 2) return;
  state.sampleIndex = (state.sampleIndex + delta + state.samples.length) % state.samples.length;
  renderHeroSample(true);
}

function startSampleLoop() {
  clearInterval(state.sampleTimer);
  state.sampleTimer = setInterval(() => {
    if (state.samplesPaused || document.visibilityState !== "visible" || reduceMotionQuery.matches) return;
    stepSample(1);
  }, 5600);
}

function updateSamplesFromBoard(rows) {
  const byHost = new Map(rows.map((r) => [r.host, r]));
  const picked = [];
  for (const url of FEATURED_ORDER) {
    const host = new URL(url).hostname;
    if (byHost.has(host)) picked.push(byHost.get(host));
  }
  for (const row of rows) {
    if (picked.length >= 8) break;
    if (!picked.includes(row)) picked.push(row);
  }
  if (!picked.length) return;

  const currentHost = state.samples[state.sampleIndex]?.host;
  const mapped = picked.map((row) => ({
    host: row.host,
    url: row.url,
    worth: row.worth,
    tier: row.tier,
    rank: row.rank,
    compare: { name: "Brittany Chiang", percent: percentOf(row.worth) },
  }));
  state.samples = mapped;
  const nextIdx = mapped.findIndex((s) => s.host === currentHost);
  state.sampleIndex = nextIdx >= 0 ? nextIdx : 0;
  renderHeroSample(false);
}

/* ---------------- 3D spring tilt ---------------- */

function initTilt() {
  if (!finePointerQuery.matches) return;

  const bodies = new Map();
  let rafId = 0;
  let lastTime = 0;

  function step(now) {
    const dt = Math.min(0.032, (now - (lastTime || now)) / 1000 || 0.016);
    lastTime = now;
    let active = false;

    for (const [el, b] of bodies) {
      if (!el.isConnected) {
        bodies.delete(el);
        continue;
      }
      const k = 210;
      const c = 22;
      b.vx += ((b.tx - b.x) * k - b.vx * c) * dt;
      b.vy += ((b.ty - b.y) * k - b.vy * c) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      el.style.setProperty("--rx", `${(-b.y * 9).toFixed(2)}deg`);
      el.style.setProperty("--ry", `${(b.x * 11).toFixed(2)}deg`);
      el.style.setProperty("--gx", `${((b.gx + 0.5) * 100).toFixed(1)}%`);
      el.style.setProperty("--gy", `${((b.gy + 0.5) * 100).toFixed(1)}%`);

      if (Math.abs(b.x - b.tx) > 0.0005 || Math.abs(b.y - b.ty) > 0.0005 || Math.abs(b.vx) > 0.002 || Math.abs(b.vy) > 0.002) {
        active = true;
      }
    }

    if (active) rafId = requestAnimationFrame(step);
    else rafId = 0;
  }

  function kick() {
    if (!rafId) {
      lastTime = 0;
      rafId = requestAnimationFrame(step);
    }
  }

  document.addEventListener("pointermove", (event) => {
    if (!finePointerQuery.matches || reduceMotionQuery.matches) return;
    const target = event.target.closest("[data-tilt-card]");
    if (!target) return;
    const rect = target.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = (event.clientX - rect.left) / rect.width - 0.5;
    const ny = (event.clientY - rect.top) / rect.height - 0.5;
    const b = bodies.get(target) || { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, gx: 0, gy: 0 };
    b.tx = Math.max(-0.6, Math.min(0.6, nx * 1.6));
    b.ty = Math.max(-0.6, Math.min(0.6, ny * 1.6));
    b.gx = nx;
    b.gy = ny;
    bodies.set(target, b);
    kick();
  }, { passive: true });

  document.addEventListener("pointerout", (event) => {
    const target = event.target.closest?.("[data-tilt-card]");
    if (!target) return;
    if (event.relatedTarget && target.contains(event.relatedTarget)) return;
    const b = bodies.get(target);
    if (b) {
      b.tx = 0;
      b.ty = 0;
      b.gx = -0.2;
      b.gy = -0.3;
      kick();
    }
  }, { passive: true });
}

/* ---------------- Count-up & confetti ---------------- */

function countUpNumbers(root) {
  const nodes = $$("[data-count-to]", root);
  if (reduceMotionQuery.matches) {
    for (const node of nodes) node.textContent = money(Number(node.dataset.countTo) || 0);
    return;
  }
  const duration = 1050;
  const start = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - start) / duration);
    const eased = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    for (const node of nodes) {
      const target = Number(node.dataset.countTo) || 0;
      node.textContent = money(Math.round(target * eased));
    }
    if (t < 1) requestAnimationFrame(tick);
  }
  for (const node of nodes) node.textContent = money(0);
  requestAnimationFrame(tick);
}

function animateBenchBars(root) {
  const bars = $$(".fw-bench-track span", root);
  for (const bar of bars) {
    const target = bar.style.width;
    if (!target || reduceMotionQuery.matches) continue;
    bar.style.transition = "none";
    bar.style.width = "0%";
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        bar.style.transition = "";
        bar.style.width = target;
      });
    });
  }
}

let fxParticles = [];
let fxRaf = 0;

function burstConfetti(originX, originY, intensity = 1) {
  if (reduceMotionQuery.matches || !els.fxCanvas) return;
  const canvas = els.fxCanvas;
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const colors = ["#2242FF", "#7C5CFF", "#FFB020", "#10B981", "#F43F5E", "#38BDF8"];
  const count = Math.round(72 * intensity);
  for (let i = 0; i < count; i += 1) {
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
    const speed = 320 + Math.random() * 520;
    fxParticles.push({
      x: originX + (Math.random() - 0.5) * 90,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      w: 6 + Math.random() * 6,
      h: 8 + Math.random() * 8,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 12,
      color: colors[i % colors.length],
      life: 0,
      maxLife: 1.3 + Math.random() * 0.6,
    });
  }

  if (!fxRaf) {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.04, (now - last) / 1000);
      last = now;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      fxParticles = fxParticles.filter((p) => p.life < p.maxLife);
      for (const p of fxParticles) {
        p.life += dt;
        p.vy += 980 * dt;
        p.vx *= 0.988;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vr * dt;
        const alpha = Math.max(0, 1 - Math.max(0, p.life / p.maxLife - 0.65) / 0.35);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * (0.5 + 0.5 * Math.cos(p.rot * 1.7)));
        ctx.restore();
      }
      if (fxParticles.length) fxRaf = requestAnimationFrame(loop);
      else {
        fxRaf = 0;
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      }
    };
    fxRaf = requestAnimationFrame(loop);
  }
}

/* ---------------- Grading loading ceremony ---------------- */

function startScan(targetLabel, isBattle = false) {
  clearInterval(state.scanTimer);
  els.resultSection.hidden = false;
  els.resultContent.innerHTML = `
    <div class="scan-wrap">
      <div class="scan-card">
        <div class="scan-grid" aria-hidden="true"></div>
        <div class="scan-beam" aria-hidden="true"></div>
        <div class="scan-center">
          <div class="scan-spinner" aria-hidden="true"></div>
          <p class="scan-kicker">${isBattle ? "Grading two contenders" : "Grading portfolio"}</p>
          <p class="scan-host">${escapeHtml(targetLabel)}</p>
        </div>
      </div>
      <ul class="scan-steps" id="scan-steps"></ul>
    </div>
  `;

  const steps = isBattle
    ? ["Fetching both homepages…", "Comparing words and work sections…", "Checking links and custom domains…", "Declaring a winner…"]
    : ["Fetching public HTML…", "Reading title, meta, and fonts…", "Counting words, links, and images…", "Stamping your Link Card…"];

  let idx = 0;
  const paintSteps = () => {
    const list = $("#scan-steps");
    if (!list) return;
    list.innerHTML = steps
      .map(
        (label, i) => `<li style="color:${i < idx ? "var(--link-text)" : i === idx ? "var(--ink)" : "var(--muted)"};font-weight:${i <= idx ? "600" : "400"}">${icon(i < idx ? "check" : "sparkles")}<span>${escapeHtml(label)}</span></li>`
      )
      .join("");
    idx = Math.min(steps.length, idx + 1);
  };
  paintSteps();
  state.scanTimer = setInterval(paintSteps, 1300);
}

function stopScan() {
  clearInterval(state.scanTimer);
  state.scanTimer = null;
}

/* ---------------- Appraise & Battle ---------------- */

async function appraise(raw, { push = true, scroll = true, keepInput = false } = {}) {
  const value = String(raw || "").trim();
  if (!value) {
    setLookupStatus("Paste your portfolio URL first.", true);
    els.urlInput.focus();
    return;
  }

  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  const seq = ++state.requestSeq;

  setMode("solo");
  if (!keepInput) els.urlInput.value = value;
  els.scoreSubmit.disabled = true;
  setLookupStatus(`Appraising ${value}…`);

  startScan(value.replace(/^https?:\/\//i, ""), false);
  if (scroll) els.resultSection.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth", block: "start" });

  try {
    const response = await fetch(`/api/score?url=${encodeURIComponent(value)}`, { signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not score that URL.");
    if (seq !== state.requestSeq) return;

    stopScan();
    state.latest = data;
    state.latestBattle = null;
    els.scoreSubmit.disabled = false;
    setLookupStatus("");

    renderResultView(data);
    syncHistory({ url: data.url }, push);
    loadBoard({ silent: true });
  } catch (error) {
    if (error?.name === "AbortError") return;
    if (seq !== state.requestSeq) return;
    stopScan();
    els.scoreSubmit.disabled = false;
    els.battleSubmit.disabled = false;
    els.resultSection.hidden = true;
    const message = error?.message || "Could not reach that site. Check the URL and try again.";
    setLookupStatus(message, true);
    showToast(message, "error");
  }
}

async function runBattle(rawA, rawB, { push = true, scroll = true } = {}) {
  const a = String(rawA || "").trim();
  const b = String(rawB || "").trim();
  if (!a || !b) {
    setLookupStatus("Enter two portfolio URLs for a battle.", true);
    (a ? els.battleB : els.battleA).focus();
    return;
  }

  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;
  const seq = ++state.requestSeq;

  setMode("battle");
  els.battleA.value = a;
  els.battleB.value = b;
  els.battleSubmit.disabled = true;
  setLookupStatus("Scouting both portfolios…");

  const labelA = a.replace(/^https?:\/\//i, "");
  const labelB = b.replace(/^https?:\/\//i, "");
  startScan(`${labelA} vs ${labelB}`, true);
  if (scroll) els.resultSection.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth", block: "start" });

  try {
    const response = await fetch(`/api/battle?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`, { signal: controller.signal });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not run that battle.");
    if (seq !== state.requestSeq) return;

    stopScan();
    state.latestBattle = data;
    state.latest = null;
    els.battleSubmit.disabled = false;
    setLookupStatus("");

    renderBattleView(data);
    syncHistory({ a: data.a.url, b: data.b.url }, push);
    loadBoard({ silent: true });
  } catch (error) {
    if (error?.name === "AbortError") return;
    if (seq !== state.requestSeq) return;
    stopScan();
    els.battleSubmit.disabled = false;
    els.scoreSubmit.disabled = false;
    els.resultSection.hidden = true;
    const message = error?.message || "Could not run that battle.";
    setLookupStatus(message, true);
    showToast(message, "error");
  }
}

function syncHistory(params, push) {
  const url = new URL(window.location.href);
  url.search = "";
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  const method = push ? "pushState" : "replaceState";
  history[method](params, "", `${url.pathname}${url.search}`);
}

function renderResultView(data) {
  const safeUrl = escapeHtml(safeHttpUrl(data.url));
  const glowColor =
    state.finish === "holo"
      ? "rgba(176, 132, 255, 0.45)"
      : state.finish === "paper"
        ? "rgba(217, 166, 60, 0.28)"
        : state.finish === "ink"
          ? "rgba(92, 116, 255, 0.32)"
          : "rgba(34, 66, 255, 0.36)";

  els.resultContent.innerHTML = `
    <div class="result-topbar">
      <button type="button" class="pill-btn subtle-pill" data-action="new-search">${icon("arrowLeft")} New search</button>
      <a class="pill-btn subtle-pill" href="${safeUrl}" target="_blank" rel="noopener noreferrer">Open ${escapeHtml(data.host)} ${icon("external")}</a>
    </div>
    <div class="result-stage">
      <div class="result-glow" aria-hidden="true" style="--stage-glow:${glowColor}"></div>
      <div id="result-card-holder">${renderCard(data, { finish: state.finish, stamp: true, animateNumber: true })}</div>
    </div>

    ${data.successful === false ? `<p class="board-status" style="margin-top:12px;color:var(--coral)">This URL did not return a clean 2xx/3xx status, so it stays off the public leaderboard.</p>` : ""}

    <div class="result-actions" role="group" aria-label="Share and export">
      <button type="button" class="action-btn action-primary" data-action="share-x">${xLogoSvg()} Share on X</button>
      <button type="button" class="action-btn" data-action="save-png">${icon("download")} Save PNG</button>
      <button type="button" class="action-btn" data-action="copy-image">${icon("image")} Copy image</button>
      <button type="button" class="action-btn" data-action="copy-link">${icon("copy")} Copy link</button>
      <button type="button" class="action-btn" data-action="go-rank">${icon("trophy")} ${data.rank ? `Rank #${data.rank}` : "View board"}</button>
    </div>

    <div class="result-subactions">
      <div class="result-finish">
        <span>Finish</span>
        <div class="finish-dots">${finishDotsHtml()}</div>
      </div>
      <button type="button" class="text-action" data-action="challenge">${icon("swords")} Challenge a friend</button>
      <button type="button" class="text-action" data-action="random-from-board">${icon("sparkles")} Try a random site</button>
    </div>

    <div class="result-grid">
      ${renderBreakdown(data)}
      ${renderAwards(data.awards)}
    </div>
  `;

  els.resultSection.hidden = false;
  countUpNumbers(els.resultContent);
  animateBenchBars(els.resultContent);
  requestAnimationFrame(() => {
    const rect = els.resultContent.getBoundingClientRect();
    const tierBoost = data.tier === "Canon" || data.tier === "Signature" ? 1.25 : 1;
    burstConfetti(Math.min(window.innerWidth - 40, Math.max(40, rect.left + rect.width / 2)), Math.max(90, rect.top + 80), tierBoost);
  });
}

function renderBattleView(data) {
  const { a, b, winner, gap } = data;
  const winnerData = winner === "a" ? a : winner === "b" ? b : null;
  const title = winnerData ? `${winnerData.host} takes the crown.` : "A dead heat.";
  const sub = winnerData
    ? `${winnerData.tier} beats ${winnerData === a ? b.tier : a.tier} on the exact same rules.`
    : `Both landed at ${money(a.worth)}. Nobody gets bragging rights today.`;

  const slot = (d, side) => {
    const isWinner = winner === side;
    const isLoser = winner !== "draw" && !isWinner;
    return `
      <div class="battle-slot${isWinner ? " is-winner" : isLoser ? " is-loser" : ""}">
        ${isWinner ? `<span class="winner-ribbon">${icon("crown")} Winner</span>` : ""}
        ${renderCard(d, { finish: state.finish, stamp: true, animateNumber: true })}
      </div>
    `;
  };

  els.resultContent.innerHTML = `
    <div class="battle-result-wrap">
      <div class="result-topbar">
        <button type="button" class="pill-btn subtle-pill" data-action="new-search">${icon("arrowLeft")} New search</button>
        <button type="button" class="pill-btn subtle-pill" data-action="rematch">${icon("refresh")} Swap &amp; rematch</button>
      </div>
      <div class="battle-banner">
        <div>
          <h3>${escapeHtml(title)}</h3>
          <p>${escapeHtml(sub)}</p>
        </div>
        <span class="gap-badge">${winnerData ? `Margin ${money(gap)}` : "Dead heat"}</span>
      </div>
      <div class="battle-grid">
        ${slot(a, "a")}
        ${slot(b, "b")}
      </div>
      <div class="battle-foot-actions">
        <button type="button" class="action-btn action-primary" data-action="battle-share-x">${xLogoSvg()} Share battle on X</button>
        <button type="button" class="action-btn" data-action="battle-save-png">${icon("download")} Save battle PNG</button>
        <button type="button" class="action-btn" data-action="battle-copy-link">${icon("copy")} Copy battle link</button>
      </div>
    </div>
  `;

  els.resultSection.hidden = false;
  countUpNumbers(els.resultContent);
  animateBenchBars(els.resultContent);
  const rect = els.resultContent.getBoundingClientRect();
  burstConfetti(rect.left + rect.width / 2, Math.max(100, rect.top + 110), 1.2);
}

function startChallenge(prefillUrl) {
  setMode("battle");
  els.battleA.value = prefillUrl || state.latest?.url || "";
  els.battleB.value = "";
  const hero = document.querySelector("#calculator");
  hero.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth", block: "start" });
  setTimeout(() => {
    (els.battleA.value ? els.battleB : els.battleA).focus();
  }, reduceMotionQuery.matches ? 0 : 420);
  showToast("Add a friend's portfolio and settle it on the board.");
}

/* ---------------- Share & export helpers ---------------- */

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  document.execCommand("copy");
  ta.remove();
}

function openTweet(text, url) {
  const intent = `https://x.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  window.open(intent, "_blank", "noopener,noreferrer");
}

async function handleResultAction(action, button) {
  try {
    if (action === "new-search") {
      state.controller?.abort();
      state.requestSeq += 1;
      stopScan();
      els.resultSection.hidden = true;
      els.scoreSubmit.disabled = false;
      els.battleSubmit.disabled = false;
      setLookupStatus("");
      history.pushState({}, "", window.location.pathname);
      document.querySelector("#calculator").scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth" });
      setTimeout(() => (state.mode === "solo" ? els.urlInput : els.battleA).focus(), 300);
      return;
    }

    if (action === "challenge") {
      startChallenge(state.latest?.url || "");
      return;
    }

    if (action === "random-from-board") {
      await pickRandomFromBoard();
      return;
    }

    if (action === "go-rank") {
      await goToRank(state.latest?.host);
      return;
    }

    if (action === "retry-board") {
      loadBoard();
      return;
    }

    if (action === "rematch" && state.latestBattle) {
      const { a, b } = state.latestBattle;
      await runBattle(b.url, a.url);
      return;
    }

    if (action === "share-x" && state.latest) {
      const url = shareUrlFor(state.latest.url, window.location.origin);
      openTweet(shareTextFor(state.latest), url);
      return;
    }

    if (action === "save-png" && state.latest) {
      if (document.fonts?.ready) await document.fonts.ready;
      button?.setAttribute("disabled", "");
      try {
        const canvas = renderCardCanvas(state.latest, state.finish);
        await downloadCanvas(canvas, `folioworth-${state.latest.host}.png`);
        showToast("Card saved as PNG.", "success");
      } finally {
        button?.removeAttribute("disabled");
      }
      return;
    }

    if (action === "copy-image" && state.latest) {
      if (document.fonts?.ready) await document.fonts.ready;
      const canvas = renderCardCanvas(state.latest, state.finish);
      try {
        await copyCanvas(canvas);
        showToast("Image copied — paste it straight into a post.", "success");
      } catch {
        await downloadCanvas(canvas, `folioworth-${state.latest.host}.png`);
        showToast("Clipboard blocked here — downloaded the PNG instead.");
      }
      return;
    }

    if (action === "copy-link" && state.latest) {
      await copyText(shareUrlFor(state.latest.url, window.location.origin));
      flashCopied(button);
      showToast("Link copied to clipboard.", "success");
      return;
    }

    if (action === "battle-share-x" && state.latestBattle) {
      openTweet(battleShareText(state.latestBattle), battleShareUrl(state.latestBattle));
      return;
    }

    if (action === "battle-save-png" && state.latestBattle) {
      if (document.fonts?.ready) await document.fonts.ready;
      const canvas = renderBattleCanvas(state.latestBattle, state.finish);
      await downloadCanvas(canvas, "folioworth-battle.png");
      showToast("Battle card saved as PNG.", "success");
      return;
    }

    if (action === "battle-copy-link" && state.latestBattle) {
      await copyText(battleShareUrl(state.latestBattle));
      flashCopied(button);
      showToast("Battle link copied — send it to a friend.", "success");
    }
  } catch (error) {
    showToast(error?.message || "That action failed. Please try again.", "error");
  }
}

function flashCopied(button) {
  if (!button) return;
  const original = button.innerHTML;
  button.classList.add("is-copied");
  button.innerHTML = `${icon("check")} Copied`;
  setTimeout(() => {
    if (!button.isConnected) return;
    button.classList.remove("is-copied");
    button.innerHTML = original;
  }, 1700);
}

function battleShareUrl(battle) {
  const u = new URL(window.location.pathname, window.location.origin);
  u.searchParams.set("a", battle.a.url);
  u.searchParams.set("b", battle.b.url);
  return u.toString();
}

async function goToRank(host) {
  if (!host) return;
  const idx = state.boardRows.findIndex((r) => r.host === host);
  if (idx >= 10 && !state.boardExpanded) {
    state.boardExpanded = true;
  }
  renderBoardRows();
  const board = document.querySelector("#leaderboard");
  board.scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth", block: "start" });
  setTimeout(() => {
    const row = $$(".board-row").find((el) => el.dataset.host === host);
    if (row) {
      row.classList.add("is-me");
      row.animate?.([{ opacity: 0.45 }, { opacity: 1 }], { duration: 650, easing: "ease-out" });
    }
  }, reduceMotionQuery.matches ? 50 : 450);
}

async function pickRandomFromBoard() {
  if (!state.boardRows.length) await loadBoard({ silent: true });
  const pool = state.boardRows.filter((r) => r.url !== state.latest?.url);
  if (!pool.length) {
    showToast("No other entries on the board yet — be the next one!");
    return;
  }
  const pick = pool[Math.floor(Math.random() * pool.length)];
  setMode("solo");
  await appraise(pick.url);
}

/* ---------------- Leaderboard ---------------- */

async function loadBoard({ silent = false } = {}) {
  if (!silent && !state.boardLoaded) {
    els.boardStatus.textContent = "Loading the board…";
  }
  $("#board-refresh .ic")?.classList.add("is-spinning");

  try {
    const response = await fetch("/api/leaderboard");
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not load the board.");

    state.boardRows = Array.isArray(data.rows) ? data.rows : [];
    state.boardTotal = data.total ?? state.boardRows.length;
    state.boardLoaded = true;

    updateSamplesFromBoard(state.boardRows);
    renderPodium(state.boardRows.slice(0, 3));
    renderBoardRows();

    els.boardStatus.textContent = state.boardRows.length
      ? `${state.boardTotal} portfolios appraised · Top 100 ranked by worth`
      : data.message || "No portfolios on the board yet. Appraise yours to open it.";
  } catch (error) {
    if (!state.boardRows.length) {
      els.podium.innerHTML = "";
      els.boardList.innerHTML = `
        <li class="sk-row" style="animation:none;justify-content:space-between;flex-wrap:wrap">
          <span style="font-size:14px;color:var(--muted)">The leaderboard could not be loaded right now.</span>
          <button type="button" class="pill-btn subtle-pill" data-action="retry-board">${icon("refresh")} Retry</button>
        </li>`;
      els.boardStatus.textContent = "Scoring still works — your lookup will place you on the board.";
    } else {
      els.boardStatus.textContent = "Board refresh failed — showing the last loaded rankings.";
    }
  } finally {
    $("#board-refresh .ic")?.classList.remove("is-spinning");
  }
}

function renderPodium(top3) {
  if (!top3.length) {
    els.podium.innerHTML = "";
    els.podium.hidden = true;
    return;
  }
  els.podium.hidden = false;

  const slots = [
    top3[1] ? { row: top3[1], cls: "podium-2 podium-order-2", num: 2, crown: false } : null,
    top3[0] ? { row: top3[0], cls: "podium-1 podium-order-1", num: 1, crown: true } : null,
    top3[2] ? { row: top3[2], cls: "podium-3 podium-order-3", num: 3, crown: false } : null,
  ].filter(Boolean);

  els.podium.innerHTML = slots
    .map(({ row, cls, num, crown }) => {
      const shareUrl = `/?url=${encodeURIComponent(row.url || `https://${row.host}`)}`;
      const hue = hashHue(row.host);
      return `
        <a class="podium-card ${cls}" href="${escapeHtml(shareUrl)}" data-appraise-link="1">
          <div class="crown-badge" aria-hidden="true">${crown ? icon("crown") : `<span style="font-family:var(--font-mono);font-size:13px;color:var(--muted)">#${num}</span>`}</div>
          <span class="site-ava podium-ava" style="--ava-hue:${hue}"><b aria-hidden="true">${escapeHtml(row.host.charAt(0).toUpperCase())}</b><img src="https://www.google.com/s2/favicons?domain=${encodeURIComponent(row.host)}&amp;sz=128" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" /></span>
          <div class="podium-mid">
            <p class="podium-host">${escapeHtml(row.host)}</p>
            <span class="podium-tier" style="--tier-soft:${tierInfo(row.tier).soft};--tier-ink:${tierInfo(row.tier).ink}"><span class="tier-pill">${icon(tierInfo(row.tier).icon)}<span>${escapeHtml(row.tier)}</span></span></span>
          </div>
          <p class="podium-worth">${money(row.worth)}</p>
          <div class="plinth" aria-hidden="true">${num}</div>
        </a>
      `;
    })
    .join("");
}

function hashHue(str) {
  let h = 0;
  for (let i = 0; i < String(str).length; i += 1) h = (h * 31 + str.charCodeAt(i)) >>> 0;
  return h % 360;
}

function renderBoardRows() {
  const rows = state.boardRows;
  const start = 3;
  const end = state.boardExpanded ? rows.length : Math.min(10, rows.length);
  const visible = rows.slice(start, end);

  const highlightHost = state.latest?.host || null;

  if (!rows.length) {
    els.boardList.innerHTML = `
      <li class="sk-row" style="animation:none;justify-content:space-between;flex-wrap:wrap;padding:24px 22px">
        <span style="font-size:14px;color:var(--muted)">No entries yet — appraise a portfolio to claim rank #1.</span>
        <button type="button" class="pill-btn subtle-pill" data-action="new-search">${icon("sparkles")} Appraise yours</button>
      </li>`;
  } else {
    els.boardList.innerHTML = visible
      .map((row) => {
        const tier = tierInfo(row.tier);
        const appraiseHref = `/?url=${encodeURIComponent(row.url || `https://${row.host}`)}`;
        return `
          <li class="board-row${row.host === highlightHost ? " is-me" : ""}" data-host="${escapeHtml(row.host)}">
            <span class="b-rank">#${row.rank}</span>
            <div class="b-person">
              ${avatarHtml(row.host, "ava-sm")}
              <div class="b-info">
                <a class="b-host-link" href="${escapeHtml(appraiseHref)}" data-appraise-link="1">${escapeHtml(row.host)}</a>
                <span class="b-tier-sub">${escapeHtml(row.tier)}</span>
              </div>
            </div>
            <span class="b-tier"><span class="tier-pill" style="--tier-soft:${tier.soft};--tier-ink:${tier.ink}">${icon(tier.icon)}<span>${escapeHtml(row.tier)}</span></span></span>
            <strong class="b-worth">${money(row.worth)}</strong>
            <a class="icon-btn b-open" href="${escapeHtml(safeHttpUrl(row.url || `https://${row.host}`))}" target="_blank" rel="noopener noreferrer" aria-label="Open ${escapeHtml(row.host)} in new tab" title="Visit ${escapeHtml(row.host)}">${icon("arrowUpRight")}</a>
          </li>
        `;
      })
      .join("");
  }

  if (rows.length > 10) {
    els.boardMore.hidden = false;
    els.boardMore.textContent = state.boardExpanded ? "Show top 10" : `Show all ${rows.length}`;
  } else {
    els.boardMore.hidden = true;
  }
}

/* ---------------- SPA link interception & popstate ---------------- */

function handleLocation(popOnly = true) {
  const params = new URLSearchParams(window.location.search);
  const urlParam = params.get("url");
  const a = params.get("a");
  const b = params.get("b");

  if (urlParam) {
    if (state.latest && new URL(state.latest.url).hostname === urlParam.replace(/^https?:\/\//i, "").split("/")[0]) return;
    appraise(urlParam, { push: false, scroll: true, keepInput: false });
  } else if (a && b) {
    runBattle(a, b, { push: false, scroll: true });
  } else if (!popOnly && (state.latest || state.latestBattle)) {
    els.resultSection.hidden = true;
    state.latest = null;
    state.latestBattle = null;
  }
}

/* ---------------- Init ---------------- */

function init() {
  mountFinishDots();
  applyTheme(state.theme);
  renderHeroSample(false);
  startSampleLoop();
  initTilt();

  els.heroStage?.addEventListener("pointerenter", () => {
    state.samplesPaused = true;
  });
  els.heroStage?.addEventListener("pointerleave", () => {
    state.samplesPaused = false;
  });
  els.heroStage?.addEventListener("focusin", () => {
    state.samplesPaused = true;
  });
  els.heroStage?.addEventListener("focusout", (e) => {
    if (!els.heroStage.contains(e.relatedTarget)) state.samplesPaused = false;
  });

  els.samplePrev?.addEventListener("click", () => stepSample(-1));
  els.sampleNext?.addEventListener("click", () => stepSample(1));

  els.themeToggle.addEventListener("click", () => {
    applyTheme(state.theme === "dark" ? "light" : "dark");
  });

  $$(".mode-tab", els.modeSwitch).forEach((btn) => {
    btn.addEventListener("click", () => setMode(btn.dataset.modeBtn));
  });

  els.scoreForm.addEventListener("submit", (e) => {
    e.preventDefault();
    appraise(els.urlInput.value);
  });

  els.battleForm.addEventListener("submit", (e) => {
    e.preventDefault();
    runBattle(els.battleA.value, els.battleB.value);
  });

  document.addEventListener("click", (event) => {
    const tryBtn = event.target.closest("[data-try-url]");
    if (tryBtn) {
      setMode("solo");
      els.urlInput.value = tryBtn.dataset.tryUrl;
      appraise(tryBtn.dataset.tryUrl);
      return;
    }

    const finishBtn = event.target.closest(".finish-dot[data-finish]");
    if (finishBtn) {
      setFinish(finishBtn.dataset.finish);
      return;
    }

    const actionBtn = event.target.closest("[data-action]");
    if (actionBtn) {
      event.preventDefault();
      handleResultAction(actionBtn.dataset.action, actionBtn);
      return;
    }

    const appraiseLink = event.target.closest("[data-appraise-link]");
    if (appraiseLink) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
      event.preventDefault();
      const rawUrl = new URL(appraiseLink.href, window.location.origin).searchParams.get("url");
      if (rawUrl) appraise(rawUrl);
    }
  });

  $("#board-refresh")?.addEventListener("click", () => {
    loadBoard();
    showToast("Refreshing the leaderboard…");
  });

  els.boardMore?.addEventListener("click", () => {
    state.boardExpanded = !state.boardExpanded;
    renderBoardRows();
  });

  $("#header-random")?.addEventListener("click", pickRandomFromBoard);

  $("#cta-solo")?.addEventListener("click", () => {
    setMode("solo");
    document.querySelector("#calculator").scrollIntoView({ behavior: reduceMotionQuery.matches ? "auto" : "smooth" });
    setTimeout(() => els.urlInput.focus(), 300);
  });
  $("#cta-challenge")?.addEventListener("click", () => startChallenge(state.latest?.url || ""));

  // Accessible exclusive FAQ accordion
  $$(".faq-trigger").forEach((trigger) => {
    trigger.addEventListener("click", () => {
      const item = trigger.closest(".faq-item");
      const willOpen = !item.classList.contains("is-open");
      $$(".faq-item").forEach((other) => {
        other.classList.remove("is-open");
        $(".faq-trigger", other)?.setAttribute("aria-expanded", "false");
      });
      if (willOpen) {
        item.classList.add("is-open");
        trigger.setAttribute("aria-expanded", "true");
      }
    });
  });

  // Remove broken favicon images so monogram fallback shows cleanly
  document.addEventListener(
    "error",
    (event) => {
      const img = event.target;
      if (img?.tagName === "IMG" && img.closest(".site-ava")) img.remove();
    },
    true
  );

  window.addEventListener("popstate", () => handleLocation(false));

  loadBoard();
  handleLocation(true);
}

init();
