import TurndownService from "turndown";
import { gfm } from "turndown-plugin-gfm";

let turndown: TurndownService | null = null;

function getTurndown(): TurndownService {
  if (!turndown) {
    turndown = new TurndownService({ headingStyle: "atx", codeBlockStyle: "fenced", bulletListMarker: "-" });
    turndown.use(gfm);
  }
  return turndown;
}

const HTML_TAG_RE = /<\/?[a-z][\s\S]*?>/i;

/**
 * Normaliza contenido del editor de texto enriquecido (HTML) a Markdown.
 * Si el contenido no parece HTML lo devuelve intacto.
 */
export function normalizeToMarkdown(value: string | null | undefined): string | null | undefined {
  if (value == null) return value;
  if (typeof value !== "string" || value.trim() === "") return value;
  if (!HTML_TAG_RE.test(value)) return value;
  try {
    const converted = getTurndown().turndown(value).trim();
    return converted.length > 0 ? converted : "";
  } catch {
    return value;
  }
}