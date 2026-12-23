export function inspectHtml(html, finalUrl) {
  const title = textContent(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
  const description = metaContent(html, "description");
  const ogTitle = metaProperty(html, "og:title");
  const ogImage = metaProperty(html, "og:image");
  const hasViewport = Boolean(findMeta(html, "name", "viewport"));
  const hasCanonical = /<link\b[^>]*rel\s*=\s*(?:"[^"]*canonical[^"]*"|'[^']*canonical[^']*'|canonical)/i.test(html);
  const hasFavicon = /<link\b[^>]*rel\s*=\s*(?:"[^"]*icon[^"]*"|'[^']*icon[^']*'|[^\s>]*icon[^\s>]*)/i.test(html);
  const hasLang = Boolean(attrValue(html.match(/<html\b[^>]*>/i)?.[0] || "", "lang"));
  const h1Count = (html.match(/<h1\b/gi) || []).length;
  const imgCount = (html.match(/<img\b/gi) || []).length;
  const imgAltCount = [...html.matchAll(/<img\b[^>]*>/gi)].filter((match) => attrValue(match[0], "alt")).length;
  const links = [...html.matchAll(/<a\b[^>]*>/gi)]
    .map((match) => attrValue(match[0], "href"))
    .filter(Boolean);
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
    templateHost: /(wix\.com|wixsite\.com|squarespace|cargo\.site|carrd\.co|webflow\.io|github\.io|vercel\.app|netlify\.app)/i.test(
      `${host} ${html.slice(0, 4000)}`
    ),
    htmlBytes: new TextEncoder().encode(html).length,
  };
}

function metaContent(html, name) {
  return textContent(findMeta(html, "name", name));
}

function metaProperty(html, property) {
  return textContent(findMeta(html, "property", property));
}

function findMeta(html, key, value) {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (attrValue(match[0], key).toLowerCase() === value.toLowerCase()) {
      return attrValue(match[0], "content");
    }
  }
  return "";
}

function attrValue(tag, name) {
  const re = new RegExp(`${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i");
  const match = tag.match(re);
  return match ? match[1] ?? match[2] ?? match[3] ?? "" : "";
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
