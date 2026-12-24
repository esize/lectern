import { JsonComponentSerializer, MiniMessage, type Component, type ResourcePacks } from "minimessage-js";

export const miniMessage = MiniMessage.miniMessage();
/** An engine that draws `<sprite>` tags from the given textures. */
export const miniMessageWith = (resourcePacks: ResourcePacks) => MiniMessage.builder().resourcePacks(resourcePacks).build();
export const jsonSerializer = JsonComponentSerializer.json();

const FULL_NAMES: Record<string, string> = {
  b: "bold",
  i: "italic",
  u: "underlined",
  st: "strikethrough",
  obf: "obfuscated",
};

function expandAliases(source: string): string {
  const names = miniMessage.highlight(source).filter((span) => span.kind === "tag-name");
  return names.reduceRight((out, span) => {
    const name = out.slice(span.start, span.end);
    const negated = name.startsWith("!");
    const full = FULL_NAMES[negated ? name.slice(1) : name];
    if (!full) return out;
    return out.slice(0, span.start) + (negated ? "!" : "") + full + out.slice(span.end);
  }, source);
}

const NEVER_SELF_CLOSING = new Set(["click", "insert", "hover"]);

function tagEnd(source: string, start: number): number {
  let quote: string | null = null;
  for (let i = start + 1; i < source.length; i++) {
    const char = source[i];
    if (quote) {
      if (char === "\\") i++;
      else if (char === quote) quote = null;
    } else if (char === "'" || char === '"') quote = char;
    else if (char === ">") return i;
    else if (char === "<") return -1;
  }
  return -1;
}

function splitArgs(body: string): string[] {
  return body.match(/(?:'(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*"|[^:])+|(?<=:)(?=:|$)/g) ?? [];
}

function quoteSlashArgsInTag(tag: string): string {
  const [name = "", ...args] = splitArgs(tag.slice(1, -1));
  if (!NEVER_SELF_CLOSING.has(name)) return tag;
  const quoted = args.map((arg) => {
    if (/^['"]/.test(arg) || !(arg.startsWith("/") || arg.endsWith("/"))) return arg;
    return arg.includes("'") ? `"${arg}"` : `'${arg}'`;
  });
  return `<${[name, ...quoted].join(":")}>`;
}

/** The engine writes arguments like `/seed` unquoted but cannot read them back, so quote them. */
function quoteSlashArgs(source: string): string {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const end = source[i] === "<" ? tagEnd(source, i) : -1;
    const step = source[i] === "\\" ? 2 : 1;
    out += end === -1 ? source.slice(i, i + step) : quoteSlashArgsInTag(source.slice(i, end + 1));
    i = end === -1 ? i + step : end + 1;
  }
  return out;
}

export function serialize(component: Component): string {
  // A document line is one component, so a line break inside one has to be written as a tag.
  return expandAliases(quoteSlashArgs(miniMessage.serialize(component))).replaceAll("\n", "<newline>");
}
