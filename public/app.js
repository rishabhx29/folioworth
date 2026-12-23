import { money, renderCard } from "./card.js";

const form = document.querySelector("#score-form");
const input = document.querySelector("#url");
const statusEl = document.querySelector("#status");
const resultEl = document.querySelector("#result");
const battleForm = document.querySelector("#battle-form");
const battleStatus = document.querySelector("#battle-status");
const battleResult = document.querySelector("#battle-result");

let latest = null;

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  await appraise(input.value);
});

document.querySelectorAll("[data-url]").forEach((button) => {
  button.addEventListener("click", async () => {
    input.value = button.dataset.url;
    await appraise(button.dataset.url);
  });
});

battleForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  await battle(
    document.querySelector("#battle-a").value,
    document.querySelector("#battle-b").value
  );
});

const params = new URLSearchParams(window.location.search);
if (params.get("url")) {
  input.value = params.get("url");
  appraise(params.get("url"));
}

loadBoard();

async function appraise(raw) {
  setStatus(statusEl, "Reading the page…");
  resultEl.hidden = true;

  try {
    const response = await fetch(`/api/score?url=${encodeURIComponent(raw)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not score that URL.");
    latest = data;
    resultEl.innerHTML = `
      ${renderCard(data)}
      <div class="ticket-actions">
        <button type="button" id="share-btn">Share this price</button>
        <button type="button" id="copy-btn">Copy link</button>
      </div>
      <p class="fineprint">${data.disclaimer}</p>
    `;
    resultEl.hidden = false;
    bindShare();
    countUp(resultEl.querySelector(".worth"));
    setStatus(statusEl, "");
    const next = new URL(window.location.href);
    next.searchParams.set("url", data.url);
    history.replaceState({}, "", next);
    await loadBoard();
  } catch (error) {
    latest = null;
    setStatus(statusEl, error.message || "Could not score that URL.", true);
  }
}

async function battle(a, b) {
  setStatus(battleStatus, "Comparing both lots…");
  battleResult.hidden = true;
  try {
    const response = await fetch(`/api/battle?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not run that battle.");
    const verdict =
      data.winner === "draw"
        ? "Draw."
        : `${data.winner === "a" ? data.a.host : data.b.host} wins by ${money(data.gap)}.`;
    battleResult.innerHTML = `
      <p class="compare">${verdict}</p>
      <div class="battle-cards">
        ${renderCard(data.a, { stamp: false })}
        ${renderCard(data.b, { stamp: false })}
      </div>
    `;
    battleResult.hidden = false;
    setStatus(battleStatus, "");
    await loadBoard();
  } catch (error) {
    setStatus(battleStatus, error.message || "Could not run that battle.", true);
  }
}

async function loadBoard() {
  const podium = document.querySelector("#podium");
  const list = document.querySelector("#board-list");
  const empty = document.querySelector("#board-empty");
  try {
    const response = await fetch("/api/leaderboard");
    const data = await response.json();
    const rows = data.rows || [];
    empty.hidden = rows.length > 0;
    if (!rows.length) {
      empty.textContent = data.message || empty.textContent;
      podium.innerHTML = "";
      list.innerHTML = "";
      return;
    }
    podium.innerHTML = rows
      .slice(0, 3)
      .map(
        (row) => `
          <article>
            <p class="rank">No. ${row.rank}</p>
            <p class="host">${row.host}</p>
            <p class="worth">${money(row.worth)}</p>
          </article>
        `
      )
      .join("");
    list.innerHTML = rows
      .slice(3)
      .map((row) => `<li><span>${row.rank}. ${row.host}</span><strong>${money(row.worth)}</strong></li>`)
      .join("");
  } catch {
    empty.hidden = false;
    empty.textContent = "The board could not be loaded.";
  }
}

function bindShare() {
  document.querySelector("#share-btn")?.addEventListener("click", () => {
    if (!latest) return;
    const text = `My portfolio is worth ${money(latest.worth)} on FolioWorth. ${latest.compare.percent}% of ${latest.compare.name}. What's yours?`;
    const url = shareUrl(latest.url);
    window.open(
      `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`,
      "_blank",
      "noopener,noreferrer"
    );
  });

  document.querySelector("#copy-btn")?.addEventListener("click", async () => {
    if (!latest) return;
    await navigator.clipboard.writeText(shareUrl(latest.url));
    const button = document.querySelector("#copy-btn");
    button.textContent = "Link copied";
    setTimeout(() => {
      button.textContent = "Copy link";
    }, 1400);
  });
}

function countUp(node) {
  if (!node || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const target = Number(node.dataset.worth || 0);
  const start = performance.now();
  const duration = 520;
  const tick = (now) => {
    const progress = Math.min(1, (now - start) / duration);
    node.textContent = money(Math.round(target * progress));
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function shareUrl(url) {
  const next = new URL(window.location.origin);
  next.searchParams.set("url", url);
  return next.toString();
}

function setStatus(node, message, isError = false) {
  node.hidden = !message;
  node.textContent = message;
  node.classList.toggle("error", Boolean(isError));
}
