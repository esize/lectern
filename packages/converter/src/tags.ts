import { Component, NamedTextColor, Tag, TagResolver } from "minimessage-js";
import { miniMessage } from "./engine";
import { PLACEHOLDER } from "./tokens";

export interface Placeholder {
  name: string;
  value: string;
  /** Parse the value as MiniMessage instead of inserting it as plain text. */
  parsed: boolean;
  /** Written as a `<name>` tag (the default) or as a PlaceholderAPI style `%name%` token. */
  kind?: "tag" | "percent";
}

export const NAMED_COLORS = Object.entries(NamedTextColor.NAMES).map(([name, color]) => ({
  name,
  hex: color.asHexString(),
}));

const TAG_NAME = /^[a-z0-9_-]+$/;

/** Resolves custom tags such as `<player>` to sample values. Entries with an unusable name are skipped. */
export function placeholderResolver(placeholders: Placeholder[]): TagResolver {
  const builder = TagResolver.builder();
  for (const { name, value, parsed, kind } of placeholders) {
    if (kind === "percent" || !TAG_NAME.test(name)) continue;
    builder.tag(name, parsed ? Tag.preProcessParsed(value) : Tag.selfClosingInserting(Component.text(value)));
  }
  return builder.build();
}

/**
 * Replaces `%name%` tokens with their sample values, as PlaceholderAPI does before the text is parsed. Names match
 * without regard to case, and tokens with no value are left alone.
 */
export function applyPercentPlaceholders(line: string, placeholders: Placeholder[]): string {
  const values = new Map(
    placeholders
      .filter((placeholder) => placeholder.kind === "percent" && placeholder.name)
      .map(({ name, value, parsed }) => [name.toLowerCase(), parsed ? value : miniMessage.escapeTags(value)]),
  );
  if (values.size === 0) return line;
  return line.replace(PLACEHOLDER, (token) => values.get(token.slice(1, -1).toLowerCase()) ?? token);
}

export function quoteArg(value: string): string {
  if (/^[a-z0-9_#.-]+$/i.test(value)) return value;
  const quote = value.includes("'") && !value.includes('"') ? '"' : "'";
  return quote + value.replace(new RegExp(`[\\\\${quote}]`, "g"), "\\$&") + quote;
}

/** The opening and closing tag for wrapping text, with arguments quoted as needed. */
export function tagPair(name: string, ...args: string[]): [open: string, close: string] {
  return [`<${[name, ...args.map(quoteArg)].join(":")}>`, `</${name}>`];
}
