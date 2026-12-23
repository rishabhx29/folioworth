export function renderCard(data, { stamp = true } = {}) {
  const awards = (data.awards || [])
    .map((award) => `<li>${escapeHtml(award)}</li>`)
    .join("");
  const breakdown = (data.breakdown || [])
    .map(
      (part) =>
        `<li><span>${escapeHtml(part.label)}</span><strong>${money(part.amount)}</strong></li>`
    )
    .join("");

  return `
    <article class="ticket${stamp ? " stamp-in" : ""}">
      <div class="ticket-top">
        <p class="host">${escapeHtml(data.host)}</p>
        <p class="tier">${escapeHtml(data.tier)}</p>
      </div>
      <p class="worth-label">Catalogued worth</p>
      <p class="worth" data-worth="${data.worth}">${money(data.worth)}</p>
      <p class="compare">
        Rank ${data.rank ?? "unlisted"}. ${data.compare.percent}% of ${escapeHtml(data.compare.name)}
      </p>
      <ul class="awards">${awards || "<li>No awards on this lot</li>"}</ul>
      <ul class="breakdown">${breakdown}</ul>
    </article>
  `;
}

export function money(value) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
