export function inspectHtml(html, finalUrl) {
  const title = textContent(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
  const description = metaContent(html, "description");
  const ogTitle = metaProperty(html, "og:title");
  const ogImage = metaProperty(html, "og:image");
  const hasViewport = /<meta[^>]+name=["']viewport["']/i.test(html);
  const hasCanonical = /<link[^>]+rel=["']canonical["']/i.test(html);
  const hasFavicon = /<link[^>]+rel=["'][^"']*icon[^"']*["']/i.test(html);
  const hasLang = /<html\b[^>]*\blang=["'][^"']+["']/i.test(html);
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  const imgCount = (html.match(/<img\b/gi) || []).length;
  const imgAltCount = (html.match(/<img\b[^>]*\balt=["'][^"']+["']/gi) || []).length;
  const links = [...html.matchAll(/<a\b[^>]*href=["']([^"']+)["']/gi)].map((match) => match[1]);
  const visible = html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ");
  const embedded = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)]
    .map((match) => match[1])
    .join(" ");
  const text = `${textContent(visible)} ${textContent(embedded)}`;
  const wordCount = text.split(/\s+/).filter((word) => word.length > 2).length;
  const host = finalUrl.hostname.replace(/^www\./, "");

  return {
    titleLen: title.length,
    descriptionLen: description.length,
    hasOg: Boolean(ogTitle || ogImage),
    hasFavicon,
    hasViewport,
    hasCanonical,
    hasLang,
    h1Count,
    imgCount,
    imgAltCount,
    hasCustomFont: /fonts\.googleapis|fonts\.gstatic|@font-face|next\/font|font-family\s*:/i.test(html),
    wordCount,
    linkCount: links.length,
    internalLinkCount: links.filter((href) => href.startsWith("/") || href.includes(host)).length,
    hasWork: /(project|work|case stud|selected work|portfolio)/i.test(text),
    hasGithub: links.some((href) => /github\.com/i.test(href)),
    hasLinkedin: links.some((href) => /linkedin\.com/i.test(href)),
    hasMail: /mailto:/i.test(html) || /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text),
    customDomain: host.split(".").length === 2,
    templateHost: /(wix\.com|squarespace|cargo\.site|carrd\.co|webflow\.io|github\.io|vercel\.app|netlify\.app)/i.test(
      `${host} ${html.slice(0, 4000)}`
    ),
    htmlBytes: html.length,
  };
}

function metaContent(html, name) {
  const re = new RegExp(`<meta[^>]+name=["']${name}["'][^>]*content=["']([^"']*)["']`, "i");
  const reFlip = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*name=["']${name}["']`, "i");
  return textContent(html.match(re)?.[1] || html.match(reFlip)?.[1] || "");
}

function metaProperty(html, property) {
  const re = new RegExp(`<meta[^>]+property=["']${property}["'][^>]*content=["']([^"']*)["']`, "i");
  const reFlip = new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]*property=["']${property}["']`, "i");
  return textContent(html.match(re)?.[1] || html.match(reFlip)?.[1] || "");
}

function textContent(value) {
  return String(value || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}
