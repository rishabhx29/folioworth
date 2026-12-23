const form = document.querySelector("#score-form");
const input = document.querySelector("#url");
const statusEl = document.querySelector("#status");
const resultEl = document.querySelector("#result");
const shareBtn = document.querySelector("#share-btn");
const copyBtn = document.querySelector("#copy-btn");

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

shareBtn.addEventListener("click", () => {
  if (!latest) return;
  const text = `My portfolio is worth ${money(latest.worth)} on FolioWorth. ${latest.compare.percent}% of ${latest.compare.name}. What's yours?`;
  const url = shareUrl(latest.url);
  const intent = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
  window.open(intent, "_blank", "noopener,noreferrer");
});

copyBtn.addEventListener("click", async () => {
  if (!latest) return;
  await navigator.clipboard.writeText(shareUrl(latest.url));
  copyBtn.textContent = "Link copied";
  setTimeout(() => {
    copyBtn.textContent = "Copy link";
  }, 1400);
});

const params = new URLSearchParams(window.location.search);
if (params.get("url")) {
  input.value = params.get("url");
  appraise(params.get("url"));
}

async function appraise(raw) {
  setStatus("Reading the page…");
  resultEl.hidden = true;

  try {
    const response = await fetch(`/api/score?url=${encodeURIComponent(raw)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not score that URL.");
    latest = data;
    render(data);
    setStatus("");
    const next = new URL(window.location.href);
    next.searchParams.set("url", data.url);
    history.replaceState({}, "", next);
  } catch (error) {
    latest = null;
    setStatus(error.message || "Could not score that URL.", true);
  }
}

function render(data) {
  document.querySelector("#result-host").textContent = data.host;
  document.querySelector("#result-tier").textContent = data.tier;
  document.querySelector("#result-worth").textContent = money(data.worth);
  document.querySelector("#result-compare").textContent =
    `${data.compare.percent}% of ${data.compare.name}. What's yours?`;

  const list = document.querySelector("#result-breakdown");
  list.innerHTML = data.breakdown
    .map(
      (part) =>
        `<li><span>${escapeHtml(part.label)}</span><strong>${money(part.amount)}</strong></li>`
    )
    .join("");

  resultEl.hidden = false;
}

function shareUrl(url) {
  const next = new URL(window.location.origin);
  next.searchParams.set("url", url);
  return next.toString();
}

function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

function setStatus(message, isError = false) {
  statusEl.hidden = !message;
  statusEl.textContent = message;
  statusEl.classList.toggle("error", Boolean(isError));
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
