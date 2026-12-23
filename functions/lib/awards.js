export function awardsFor(metrics) {
  const awards = [];
  if (metrics.customDomain) awards.push("Custom Domain");
  if (metrics.hasGithub) awards.push("Open Trail");
  if (metrics.hasOg && metrics.hasFavicon && metrics.descriptionLen >= 40) awards.push("Complete Card");
  if (metrics.hasWork && metrics.wordCount >= 400) awards.push("Case Study");
  if (metrics.hasViewport && metrics.h1Count === 1 && metrics.titleLen >= 8) awards.push("Catalog Ready");
  if (!metrics.hasWork || metrics.wordCount < 80) awards.push("Thin Lot");
  return awards;
}
