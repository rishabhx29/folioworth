export function pricePage(metrics, { status, https }) {
  const m = metrics;
  const statusOk = status >= 200 && status < 400;
  const parts = [];

  parts.push(line("Starting value", 4000));
  parts.push(line("Live page", statusOk ? 1500 : 200));
  parts.push(line("HTTPS", https ? 800 : 100));

  const identity =
    (m.titleLen >= 8 ? 1400 : 200) +
    (m.descriptionLen >= 40 ? 1600 : 200) +
    (m.hasOg ? 1200 : 100) +
    (m.hasFavicon ? 400 : 50);
  parts.push(line("Identity", identity));

  const craft =
    (m.hasViewport ? 1400 : 100) +
    (m.h1Count === 1 ? 1200 : m.h1Count > 1 ? 400 : 50) +
    (m.hasCustomFont ? 2000 : 200) +
    (m.imgCount > 0 ? Math.min(2000, 300 + m.imgAltCount * 80) : 50) +
    (m.hasCanonical ? 400 : 50) +
    (m.hasLang ? 300 : 0);
  parts.push(line("Craft", craft));

  const work = m.hasWork
    ? 7000 + Math.min(12000, Math.round(Math.sqrt(m.linkCount + m.internalLinkCount) * 700))
    : 200;
  parts.push(line("Work shown", work));

  parts.push(line("Writing", Math.min(14000, Math.round(Math.sqrt(Math.max(m.wordCount, 1)) * 240))));
  parts.push(line("Page depth", Math.min(8000, Math.round(Math.sqrt(Math.max(m.htmlBytes, 1)) * 16))));

  const contact =
    (m.hasGithub ? 1400 : 0) + (m.hasLinkedin ? 1200 : 0) + (m.hasMail ? 1000 : 0) || 50;
  parts.push(line("Contact trail", contact));
  parts.push(line("Custom domain", m.customDomain ? 2800 : 400));

  if (m.templateHost) {
    parts.push(line("Template host", -1500));
  }

  let sum = parts.reduce((total, part) => total + part.amount, 0);
  if (!m.hasWork) sum *= 0.45;
  if (m.wordCount < 80) sum *= 0.75;

  const worth = Math.max(1500, Math.round(sum / 25) * 25);
  return {
    worth,
    tier: tierFor(worth),
    breakdown: parts,
  };
}

export function tierFor(worth) {
  if (worth >= 120000) return "Canon";
  if (worth >= 85000) return "Signature";
  if (worth >= 55000) return "Studio";
  if (worth >= 32000) return "Hireable";
  if (worth >= 16000) return "Side project";
  return "Sketch";
}

function line(label, amount) {
  return { label, amount: Math.round(amount / 25) * 25 };
}
