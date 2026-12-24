import { Component, NamedTextColor, TextColor, TextDecoration } from "minimessage-js";
import { serialize } from "./engine";

export interface LegacyOptions {
  /** Treat `#RRGGBB` with no prefix as a colour. Default false. */
  bareHex?: boolean;
  /** Leave `<tag>` sequences as MiniMessage instead of escaping them. Default true. */
  keepMiniMessageTags?: boolean;
}

const COLORS: Record<string, TextColor> = {
  "0": NamedTextColor.BLACK,
  "1": NamedTextColor.DARK_BLUE,
  "2": NamedTextColor.DARK_GREEN,
  "3": NamedTextColor.DARK_AQUA,
  "4": NamedTextColor.DARK_RED,
  "5": NamedTextColor.DARK_PURPLE,
  "6": NamedTextColor.GOLD,
  "7": NamedTextColor.GRAY,
  "8": NamedTextColor.DARK_GRAY,
  "9": NamedTextColor.BLUE,
  a: NamedTextColor.GREEN,
  b: NamedTextColor.AQUA,
  c: NamedTextColor.RED,
  d: NamedTextColor.LIGHT_PURPLE,
  e: NamedTextColor.YELLOW,
  f: NamedTextColor.WHITE,
};

const DECORATIONS: Record<string, TextDecoration> = {
  k: TextDecoration.OBFUSCATED,
  l: TextDecoration.BOLD,
  m: TextDecoration.STRIKETHROUGH,
  n: TextDecoration.UNDERLINED,
  o: TextDecoration.ITALIC,
};

const MARKER = String.raw`(?:\\u00a7|[&§])`;
const HEX = "[0-9a-f]{6}";
const PREFIXED = `${MARKER}(?:x(?:${MARKER}[0-9a-f]){6}|#${HEX}|[0-9a-fk-or])`;
const TAG = /<[/!?#]?[a-z0-9_-][^<>\n]*>/gi;

function codePattern(options: Required<LegacyOptions>): RegExp {
  const forms = [PREFIXED, String.raw`\{#${HEX}\}`];
  if (!options.keepMiniMessageTags) forms.push(`<#${HEX}>`);
  if (options.bareHex) forms.push(`#${HEX}(?![0-9a-f])`);
  return new RegExp(forms.join("|"), "gi");
}

export function hasLegacyCodes(input: string): boolean {
  return new RegExp(`${PREFIXED}|\\{#${HEX}\\}`, "i").test(input);
}

type Code = { color: TextColor | null } | { decoration: TextDecoration };

function readCode(match: string): Code {
  const body = match.replace(/\\u00a7|[&§]/gi, "").toLowerCase();
  const hex = /^x([0-9a-f]{6})$/.exec(body) ?? /#([0-9a-f]{6})/.exec(body);
  if (hex?.[1]) return { color: TextColor.color(parseInt(hex[1], 16)) };
  const decoration = DECORATIONS[body];
  if (decoration) return { decoration };
  return { color: COLORS[body] ?? null };
}

interface Run {
  color: TextColor | null;
  decoration: TextDecoration | null;
  parts: (string | Run)[];
}

const newRun = (color: TextColor | null, decoration: TextDecoration | null): Run => ({ color, decoration, parts: [] });

function parseRuns(line: string, pattern: RegExp): Run[] {
  const segments = [newRun(null, null)];
  let path = [...segments];
  const current = () => path[path.length - 1] as Run;
  const pushText = (text: string) => {
    if (text) current().parts.push(text);
  };

  let cursor = 0;
  for (const match of line.matchAll(pattern)) {
    pushText(line.slice(cursor, match.index));
    cursor = match.index + match[0].length;
    const code = readCode(match[0]);
    if ("color" in code) {
      const segment = newRun(code.color, null);
      segments.push(segment);
      path = [segment];
      continue;
    }
    if (path.some((run) => run.decoration === code.decoration)) continue;
    const child = newRun(null, code.decoration);
    current().parts.push(child);
    path.push(child);
  }
  pushText(line.slice(cursor));
  return segments;
}

function toComponent(run: Run): Component | null {
  const children = run.parts
    .map((part) => (typeof part === "string" ? Component.text(part) : toComponent(part)))
    .filter((child) => child !== null);
  if (children.length === 0) return null;
  let component = Component.empty().color(run.color);
  if (run.decoration) component = component.decorate(run.decoration);
  return component.append(...children);
}

function unusedChar(input: string): string {
  let code = 0xe000;
  while (input.includes(String.fromCharCode(code))) code++;
  return String.fromCharCode(code);
}

function convertLine(line: string, options: Required<LegacyOptions>): string {
  const tags: string[] = [];
  const sentinel = unusedChar(line);
  const source = options.keepMiniMessageTags
    ? line.replace(TAG, (tag) => {
        tags.push(tag);
        return sentinel;
      })
    : line;

  const components = parseRuns(source, codePattern(options))
    .map(toComponent)
    .filter((component) => component !== null);
  const output = serialize(Component.empty().append(...components));
  if (tags.length === 0) return output;
  return output
    .split(sentinel)
    .map((chunk, index) => chunk + (tags[index] ?? ""))
    .join("");
}

export function legacyToMiniMessage(input: string, options: LegacyOptions = {}): string {
  const resolved = { bareHex: false, keepMiniMessageTags: true, ...options };
  return input
    .split(/\r?\n/)
    .map((line) => convertLine(line, resolved))
    .join("\n");
}
