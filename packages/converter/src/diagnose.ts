import { miniMessage } from "./engine";

export interface Diagnostic {
  from: number;
  to: number;
  severity: "hint" | "warning";
  message: string;
}

export const TAG_NAMES = [
  "black", "dark_blue", "dark_green", "dark_aqua", "dark_red", "dark_purple", "gold", "gray", "dark_gray", "blue",
  "green", "aqua", "red", "light_purple", "yellow", "white", "color", "shadow", "bold", "italic", "underlined",
  "strikethrough", "obfuscated", "reset", "click", "hover", "key", "lang", "lang_or", "insert", "rainbow", "gradient",
  "transition", "font", "newline", "selector", "score", "nbt", "pride", "sprite", "head",
];

/** Tags that insert content or act on their own, so leaving them unclosed is normal. */
const STANDALONE = new Set([
  "reset", "newline", "br", "key", "lang", "tr", "translate", "lang_or", "tr_or", "translate_or", "selector", "sel",
  "score", "nbt", "data", "sprite", "head",
]);

const TAG_LIKE = /<(\/?)[!?#]?([a-z0-9_#-][^<>\s:/]*)[^<>]*>/gi;

function literalTags(line: string, start: number, end: number, ignore: ReadonlySet<string>): Diagnostic[] {
  return [...line.slice(start, end).matchAll(TAG_LIKE)].flatMap((match): Diagnostic[] => {
    const from = start + match.index;
    const closing = match[1] === "/";
    if (line[from - 1] === "\\" || ignore.has((match[2] ?? "").toLowerCase())) return [];
    return [
      {
        from,
        to: from + match[0].length,
        severity: "warning",
        message: closing ? "No matching opening tag, so this is shown as text." : "Unknown tag, so this is shown as text.",
      },
    ];
  });
}

/** Problems in one line of MiniMessage. `ignore` lists custom tag names that are resolved elsewhere. */
export function diagnose(line: string, ignore: ReadonlySet<string> = new Set()): Diagnostic[] {
  const spans = miniMessage.highlight(line);
  return spans.flatMap((span, index): Diagnostic[] => {
    if (span.kind === "text") return literalTags(line, span.start, span.end, ignore);
    if (span.kind !== "tag-name" || span.pairId !== undefined) return [];
    const opener = spans[index - 1];
    const name = line.slice(span.start, span.end).toLowerCase();
    const selfClosed = line.slice(span.end, line.indexOf(">", span.end) + 1).endsWith("/>");
    if (!opener || line.slice(opener.start, opener.end) !== "<" || STANDALONE.has(name) || selfClosed) return [];
    return [
      { from: opener.start, to: span.end, severity: "hint", message: "Not closed, so it applies to the rest of the line." },
    ];
  });
}
