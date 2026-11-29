const INVISIBLE_ENTITY_RE =
  /&(?:zwnj|zwj|#0*8204|#0*8205|#x200[cC];|#x200[dD];|#0*847|#x34[fF];)/gi;

const INVISIBLE_CHAR_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD\u034F\u180E]/g;

const FORBIDDEN_TAGS = new Set([
  "script",
  "style",
  "link",
  "iframe",
  "object",
  "embed",
  "meta",
  "base",
  "form",
  "input",
  "textarea",
  "select",
]);

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "div",
  "span",
  "a",
  "img",
  "ul",
  "ol",
  "li",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "table",
  "tbody",
  "thead",
  "tfoot",
  "tr",
  "td",
  "th",
  "blockquote",
  "hr",
  "pre",
  "code",
  "center",
  "font",
  "small",
  "sup",
  "sub",
  "details",
  "summary",
]);

const GLOBAL_ATTR = new Set(["class", "id", "title", "role", "aria-label"]);

const NAMED_ENTITY_RE =
  /&(nbsp|amp|lt|gt|quot|apos|rsquo|lsquo|rdquo|ldquo|mdash|ndash|hellip|copy|reg|trade|bull|middot);/gi;

function decodeHtmlEntitiesOnce(input: string): string {
  if (!input.includes("&")) return input;
  if (typeof document !== "undefined") {
    const doc = new DOMParser().parseFromString(
      `<template>${input}</template>`,
      "text/html",
    );
    const tpl = doc.querySelector("template");
    return tpl?.textContent ?? input;
  }
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, h) =>
      String.fromCodePoint(parseInt(h, 16)),
    )
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(NAMED_ENTITY_RE, (m) => {
      const key = m.slice(1, -1).toLowerCase();
      const map: Record<string, string> = {
        nbsp: " ",
        amp: "&",
        lt: "<",
        gt: ">",
        quot: '"',
        apos: "'",
        rsquo: "'",
        lsquo: "'",
        rdquo: '"',
        ldquo: '"',
        mdash: "—",
        ndash: "–",
        hellip: "…",
        copy: "©",
        reg: "®",
        trade: "™",
        bull: "•",
        middot: "·",
      };
      return map[key] ?? m;
    });
}

/** Decode HTML entities (named + numeric), including double-encoded mail content. */
export function decodeHtmlEntities(input: string): string {
  let out = input;
  for (let i = 0; i < 6; i++) {
    const next = decodeHtmlEntitiesOnce(out);
    if (next === out) break;
    out = next;
  }
  return cleanBrokenEntityFragments(out);
}

/** Remove stray partial entity fragments after decoding (e.g. lone "&#"). */
export function cleanBrokenEntityFragments(text: string): string {
  let out = text;
  out = out.replace(/&#(\d{1,7})(?![0-9;])/g, (_, n) =>
    String.fromCodePoint(Number(n)),
  );
  out = out.replace(/&#x([0-9a-fA-F]{1,7})(?![0-9a-fA-F;])/gi, (_, h) =>
    String.fromCodePoint(parseInt(h, 16)),
  );
  out = out.replace(/&#x?(?=\s|$|[.,;:!?)\]])/gi, "");
  out = out.replace(/(?:^|\s)&#(?:\s|$)/g, " ");
  return out;
}

/** Sidebar / list one-line preview. */
export function formatMailListPreview(preview: string): string {
  if (!preview.trim()) return "";
  let t = stripInvisibleEmailNoise(preview);
  t = decodeHtmlEntities(t);
  return t.replace(/\s+/g, " ").trim();
}

export function decodeMailPlainBody(text: string): string {
  if (!text) return "";
  return decodeHtmlEntities(stripInvisibleEmailNoise(text));
}

/** Split a plain-text reply so `>` / `>>>` lines become a collapsed quote. */
export function splitPlainQuotes(text: string): { fresh: string; quoted: string } | null {
  const lines = text.split(/\n/);
  let quoteStart = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    if (
      /^\s*>{1,}/.test(line) ||
      /^\s*On .+ wrote:\s*$/i.test(line) ||
      /^\s*-{2,}\s*original message\s*-{2,}\s*$/i.test(line)
    ) {
      quoteStart = i;
      break;
    }
  }
  if (quoteStart < 0) return null;
  const fresh = lines.slice(0, quoteStart).join("\n").trim();
  const quoted = lines
    .slice(quoteStart)
    .map((line) => line.replace(/^\s*>+\s?/, ""))
    .join("\n")
    .trim();
  if (!quoted) return null;
  return { fresh, quoted };
}

function parseCssPx(raw: string): number | null {
  const v = raw.trim();
  const px = /^([\d.]+)\s*px$/i.exec(v);
  if (px) return Number(px[1]);
  const pt = /^([\d.]+)\s*pt$/i.exec(v);
  if (pt) return Number(pt[1]) * 1.333;
  const em = /^([\d.]+)\s*(em|rem)$/i.exec(v);
  if (em) return Number(em[1]) * 16;
  const pct = /^([\d.]+)\s*%$/i.exec(v);
  if (pct) return (Number(pct[1]) / 100) * 16;
  return null;
}

/** Shrink banner-sized type. Leave normal body sizes alone. */
export function clampMailStyle(style: string, tag: string): string {
  let out = style
    .replace(/expression\s*\(/gi, "")
    .replace(/url\s*\(\s*javascript/gi, "url(blocked")
    .replace(/position\s*:\s*fixed/gi, "position:relative")
    .replace(/letter-spacing\s*:\s*[^;]+/gi, "letter-spacing:normal")
    .replace(/word-spacing\s*:\s*[^;]+/gi, "word-spacing:normal")
    .replace(/word-break\s*:\s*[^;]+/gi, "word-break:normal")
    .replace(/overflow-wrap\s*:\s*anywhere/gi, "overflow-wrap:break-word")
    .replace(/white-space\s*:\s*nowrap/gi, "white-space:normal")
    .replace(/min-width\s*:\s*[\d.]+px/gi, "min-width:0");

  if (tag === "table" || tag === "td" || tag === "th" || tag === "div") {
    out = out.replace(/(?:^|;)\s*width\s*:\s*[\d.]+px/gi, ";width:100%");
  }

  out = out.replace(/font-size\s*:\s*([^;]+)/gi, (_all, raw: string) => {
    const value = String(raw).trim();
    const px = parseCssPx(value);
    if (px == null) {
      if (/xx-large|xxx-large|larger/i.test(value)) return "font-size:18px";
      return `font-size:${value}`;
    }
    const cap = tag === "h1" || tag === "h2" || tag === "font" ? 18 : 16;
    if (px > cap) return `font-size:${cap}px`;
    if (px > 0 && px < 11) return "font-size:13px";
    return `font-size:${Math.round(px)}px`;
  });
  return out.replace(/^;+/, "");
}

function hasContentBefore(el: Element): boolean {
  const root = el.ownerDocument.body;
  let current: Node | null = el;
  while (current && current !== root) {
    let prev: Node | null = current.previousSibling;
    while (prev) {
      if ((prev.textContent ?? "").replace(/\s+/g, "").length > 0) return true;
      prev = prev.previousSibling;
    }
    current = current.parentNode;
  }
  return false;
}

function collapseQuoteBlocks(doc: Document) {
  const quotes = [...doc.body.querySelectorAll(".gmail_quote, blockquote")];
  for (const quote of quotes) {
    if (!(quote instanceof Element)) continue;
    if (quote.closest("details")) continue;
    if (!hasContentBefore(quote)) continue;
    const details = doc.createElement("details");
    details.className = "mail-quote";
    const summary = doc.createElement("summary");
    summary.textContent = "Show quoted text";
    quote.parentNode?.insertBefore(details, quote);
    details.appendChild(summary);
    details.appendChild(quote);
  }
}

export function stripInvisibleEmailNoise(html: string): string {
  let out = html;
  out = out.replace(INVISIBLE_ENTITY_RE, " ");
  out = out.replace(INVISIBLE_CHAR_RE, "");
  out = out.replace(/(?:\s|&nbsp;|\u00A0){4,}/gi, " ");
  out = out.replace(/(<br\s*\/?>\s*){4,}/gi, "<br /><br />");
  return out;
}

function isSafeUrl(url: string, kind: "href" | "src") {
  const t = url.trim().toLowerCase();
  if (!t) return false;
  if (t.startsWith("javascript:") || t.startsWith("data:text/html")) return false;
  if (kind === "href") {
    return (
      t.startsWith("http://") ||
      t.startsWith("https://") ||
      t.startsWith("mailto:") ||
      t.startsWith("tel:") ||
      t.startsWith("#") ||
      t.startsWith("/api/mail/attachment")
    );
  }
  return (
    t.startsWith("http://") ||
    t.startsWith("https://") ||
    t.startsWith("cid:") ||
    t.startsWith("/api/mail/attachment") ||
    t.startsWith("data:image/")
  );
}

const BARE_URL_RE =
  /\bhttps?:\/\/[^\s<>"']+|\bwww\.[^\s<>"']+/gi;

function shortLinkLabel(href: string, text: string): string {
  const t = text.trim();
  if (t && t.length <= 52 && !/^https?:\/\//i.test(t)) return t;
  try {
    const url = new URL(href.startsWith("http") ? href : `https://${href}`);
    const host = url.hostname.replace(/^www\./, "");
    const path =
      url.pathname.length > 1
        ? url.pathname.length > 28
          ? `${url.pathname.slice(0, 26)}…`
          : url.pathname
        : "";
    return `${host}${path}`;
  } catch {
    return t.length > 52 ? `${t.slice(0, 49)}…` : t || href;
  }
}

function linkifyBareUrlsInDocument(doc: Document) {
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
  const textNodes: Text[] = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode as Text);

  for (const node of textNodes) {
    const parent = node.parentElement;
    if (!parent || parent.closest("a, pre, code, script, style")) continue;
    const raw = node.textContent ?? "";
    if (!BARE_URL_RE.test(raw)) continue;
    BARE_URL_RE.lastIndex = 0;

    const frag = doc.createDocumentFragment();
    let last = 0;
    for (const match of raw.matchAll(BARE_URL_RE)) {
      const url = match[0];
      const index = match.index ?? 0;
      if (index > last) frag.appendChild(doc.createTextNode(raw.slice(last, index)));
      const href = url.startsWith("http") ? url : `https://${url}`;
      const a = doc.createElement("a");
      a.setAttribute("href", href);
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
      a.textContent = shortLinkLabel(href, url);
      a.className = "mail-bubble-link";
      frag.appendChild(a);
      last = index + url.length;
    }
    if (last < raw.length) frag.appendChild(doc.createTextNode(raw.slice(last)));
    parent.replaceChild(frag, node);
  }
}

function unwrapLayoutShell(doc: Document) {
  const body = doc.body;
  for (let pass = 0; pass < 4; pass++) {
    const only = body.children.length === 1 ? body.firstElementChild : null;
    if (!only) break;

    if (
      only.tagName === "DIV" &&
      only.childElementCount === 1 &&
      only.firstElementChild?.tagName === "TABLE"
    ) {
      body.innerHTML = only.innerHTML;
      continue;
    }

    if (only.tagName === "TABLE") {
      const w = only.getAttribute("width") ?? "";
      const n = Number.parseInt(w, 10);
      const wide = w === "100%" || (Number.isFinite(n) && n >= 480);
      if (wide || !w) {
        const innerTd = only.querySelector("td");
        if (innerTd?.innerHTML.trim()) {
          body.innerHTML = innerTd.innerHTML;
          continue;
        }
      }
    }
    break;
  }
}

function sanitizeDomForBubble(doc: Document): string {
  unwrapLayoutShell(doc);

  const all = [...doc.body.querySelectorAll("*")];
  const toRemove: Element[] = [];
  const toUnwrap: Element[] = [];

  for (const el of all) {
    const tag = el.tagName.toLowerCase();
    if (FORBIDDEN_TAGS.has(tag)) {
      toRemove.push(el);
      continue;
    }
    if (!ALLOWED_TAGS.has(tag)) {
      toUnwrap.push(el);
    }
  }

  for (const el of toUnwrap) {
    const parent = el.parentNode;
    if (!parent) continue;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
  }

  for (const el of toRemove) {
    el.remove();
  }

  for (const el of [...doc.body.querySelectorAll("*")]) {
    const tag = el.tagName.toLowerCase();
    if (!ALLOWED_TAGS.has(tag)) continue;

    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on")) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === "href" && !isSafeUrl(attr.value, "href")) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (name === "src" && !isSafeUrl(attr.value, "src")) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (
        !GLOBAL_ATTR.has(name) &&
        !["href", "src", "alt", "colspan", "rowspan", "align", "valign"].includes(
          name,
        ) &&
        !name.startsWith("aria-")
      ) {
        if (name === "width" || name === "height") {
          if (tag === "img" && name === "height") {
            el.removeAttribute(attr.name);
            continue;
          }
          if (tag !== "img") {
            el.removeAttribute(attr.name);
            continue;
          }
        }
        if (name === "size" && tag === "font") {
          const n = Number(attr.value);
          const px = n >= 6 ? 18 : n >= 4 ? 16 : 14;
          const prev = el.getAttribute("style") ?? "";
          el.setAttribute("style", clampMailStyle(`${prev};font-size:${px}px`, tag));
          el.removeAttribute(attr.name);
          continue;
        }
        if (name === "open" && tag === "details") continue;
        if (name === "style") {
          el.setAttribute("style", clampMailStyle(attr.value, tag));
          continue;
        }
        el.removeAttribute(attr.name);
      }
    }

    if (tag === "a") {
      el.setAttribute("target", "_blank");
      el.setAttribute("rel", "noopener noreferrer");
      el.classList.add("mail-bubble-link");
      const href = el.getAttribute("href") ?? "";
      const label = el.textContent?.trim() ?? "";
      if (href && label === href && label.length > 80) {
        el.textContent = shortLinkLabel(href, label);
      }
    }

    if (tag === "img") {
      el.setAttribute("loading", "lazy");
      el.setAttribute("decoding", "async");
      const existing = clampMailStyle(el.getAttribute("style") ?? "", tag);
      el.setAttribute(
        "style",
        `${existing};max-width:100%;height:auto;`.replace(/^;/, ""),
      );
    }

    if (tag === "table" || tag === "td" || tag === "th") {
      const existing = el.getAttribute("style") ?? "";
      el.setAttribute(
        "style",
        `${existing};max-width:100%;`.replace(/^;/, ""),
      );
    }
  }

  linkifyBareUrlsInDocument(doc);
  collapseQuoteBlocks(doc);
  return doc.body.innerHTML.trim();
}

/** Minimal legacy strip (scripts/events) — used outside thread bubbles. */
export function sanitizeEmailHtml(html: string) {
  let out = html;
  out = out.replace(/<script[\s\S]*?<\/script>/gi, "");
  out = out.replace(/<link[^>]+rel=["']?stylesheet["']?[^>]*>/gi, "");
  out = out.replace(/\s+on\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "");
  out = out.replace(/href\s*=\s*["']javascript:[^"']*["']/gi, 'href="#"');
  out = out.replace(/src\s*=\s*["']javascript:[^"']*["']/gi, 'src=""');
  const bodyMatch = out.match(/<body[^>]*>([\s\S]*)<\/body>/i);
  if (bodyMatch) out = bodyMatch[1]!;
  return out;
}

/** Thread bubble: decode entities, strip invisible filler, keep safe HTML. */
export function sanitizeEmailHtmlForBubble(html: string): string {
  let work = stripInvisibleEmailNoise(html);
  work = sanitizeEmailHtml(work);

  if (typeof document === "undefined") {
    return work;
  }

  const doc = new DOMParser().parseFromString(work, "text/html");
  try {
    return sanitizeDomForBubble(doc);
  } catch {
    return work;
  }
}