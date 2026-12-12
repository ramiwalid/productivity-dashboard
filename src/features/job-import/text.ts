import * as cheerio from "cheerio";

const MAX_DESCRIPTION = 20_000;
const BLOCKS = "p, div, section, article, header, ul, ol, h1, h2, h3, h4, h5, h6, tr, table";

/** Decodes entities and collapses whitespace. Empty strings become null. */
export function cleanText(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const text = cheerio.load(`<body>${String(value).replace(/</g, "&lt;")}</body>`)("body").text();
  return text.replace(/\s+/g, " ").trim() || null;
}

/** Turns a posting's HTML into readable plain text with bullets and paragraphs. */
export function htmlToText(value: unknown): string | null {
  if (typeof value !== "string") return null;
  // Some sites escape their HTML, so "&lt;p&gt;" has to be decoded first.
  const html = /&lt;\/?[a-z]/i.test(value) ? cheerio.load(value).text() : value;
  const $ = cheerio.load(html);
  $("script, style, noscript").remove();
  // Plain-text postings carry meaning in their line breaks. HTML ones don't.
  if ($("body").find("*").length > 0) {
    $("body *")
      .contents()
      .each((_, node) => {
        if (node.type === "text") node.data = node.data.replace(/\s+/g, " ");
      });
  }
  $("br").replaceWith("\n");
  $("li").each((_, item) => {
    $(item).prepend("\n• ");
  });
  $(BLOCKS).each((_, block) => {
    $(block).prepend("\n").append("\n");
  });
  const text = $("body")
    .text()
    .replace(/[^\S\n]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/•\s*\n+/g, "• ")
    .replace(/\n+(?=• )/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text.slice(0, MAX_DESCRIPTION) || null;
}
