import { Component, NamedTextColor, ShadowColor } from "minimessage-js";
import { jsonSerializer, miniMessage, serialize } from "./engine";
import { parseSnbt } from "./snbt";

export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };
export type JsonDialect = "modern" | "legacy";

export interface JsonImportOptions {
  /**
   * How to read a top-level array: as one component whose first element is the parent (tellraw style), or as one line
   * per element (a lore list). By default an array that starts with an empty string is one component.
   */
  arrayAs?: "component" | "lines";
}

const CONTENT_KEYS = ["text", "translate", "score", "selector", "keybind", "nbt", "sprite", "player"];

const PASS_THROUGH = new Set([
  "text", "translate", "fallback", "score", "selector", "keybind", "nbt", "interpret", "block", "entity",
  "storage", "atlas", "sprite", "player", "hat", "font", "insertion", "object", "type", "source",
]);
const DECORATIONS = new Set(["bold", "italic", "underlined", "strikethrough", "obfuscated"]);
const CLICK_FIELDS: Record<string, string> = {
  open_url: "url",
  open_file: "path",
  run_command: "command",
  suggest_command: "command",
  change_page: "page",
  copy_to_clipboard: "value",
};

const isObject = (value: Json | undefined): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function normalizeColor(color: Json): string | null {
  const name = String(color).toLowerCase().replace("grey", "gray");
  if (name.startsWith("#")) return name;
  return NamedTextColor.NAMES[name]?.asHexString() ?? null;
}

function normalizeClick(event: Json): JsonObject | null {
  if (!isObject(event)) return null;
  const action = String(event.action);
  const field = CLICK_FIELDS[action];
  if (!field) return null;
  const value = event[field] ?? event.value;
  if (value === undefined || value === null) return null;
  return { action, [field]: action === "change_page" ? Number(value) : String(value) };
}

function normalizeHover(event: Json): JsonObject | null {
  if (!isObject(event)) return null;
  const { action, contents } = event;
  if (action === "show_text") {
    const value = event.value ?? contents;
    return value === undefined ? null : { action, value: normalize(value) };
  }
  if (action === "show_item") {
    const item = typeof contents === "string" ? { id: contents } : (contents ?? event);
    if (!isObject(item) || typeof item.id !== "string") return null;
    return { action, id: item.id, count: Number(item.count ?? 1) };
  }
  if (action === "show_entity") {
    const entity = isObject(contents) ? { id: contents.type, uuid: contents.id, name: contents.name } : event;
    if (entity.id === undefined || entity.uuid === undefined) return null;
    const normalized: JsonObject = { action, id: entity.id, uuid: entity.uuid };
    if (entity.name !== undefined && entity.name !== null) normalized.name = normalize(entity.name);
    return normalized;
  }
  return null;
}

/** Rewrites either JSON dialect into the modern shape the engine accepts, dropping what it cannot read. */
function normalize(value: Json): Json {
  if (Array.isArray(value)) return value.map(normalize);
  if (!isObject(value)) return value === null ? "" : String(value);

  // Minecraft requires content, but components in the wild often hold only styling and children.
  const out: JsonObject = CONTENT_KEYS.some((key) => key in value) ? {} : { text: "" };
  for (const [key, child] of Object.entries(value)) {
    if (PASS_THROUGH.has(key)) out[key] = child;
    else if (DECORATIONS.has(key)) out[key] = child === true || child === "true" || child === 1;
    else if (key === "extra" || key === "with") out[key] = Array.isArray(child) ? child.map(normalize) : [];
    else if (key === "separator") out[key] = normalize(child);
    else if (key === "color") assign(out, key, normalizeColor(child));
    else if (key === "clickEvent" || key === "click_event") assign(out, "click_event", normalizeClick(child));
    else if (key === "hoverEvent" || key === "hover_event") assign(out, "hover_event", normalizeHover(child));
  }
  return out;
}

function assign(target: JsonObject, key: string, value: Json): void {
  if (value !== null) target[key] = value;
}

function readShadow(value: Json | undefined): ShadowColor | null {
  if (typeof value === "number") return ShadowColor.shadowColor(value >>> 0);
  if (!Array.isArray(value) || value.length !== 4) return null;
  const [r, g, b, a] = value.map((channel) => Math.round(Number(channel) * 255) & 0xff) as [number, number, number, number];
  return ShadowColor.shadowColor(((a << 24) | (r << 16) | (g << 8) | b) >>> 0);
}

/** Text with nothing to show, such as an empty component that only carries a click handler. */
const isBlank = (value: Json): boolean =>
  value === "" || (isObject(value) && value.text === "" && (!Array.isArray(value.extra) || value.extra.every(isBlank)));

const FORMAT_SPEC = /%(?:(\d+)\$)?s/g;

/**
 * A `translate` value containing `%s` is not a translation key but a format string, which servers use to join parts.
 * Returns the equivalent plain component, with the arguments placed inline.
 */
function formatString(value: JsonObject): JsonObject | null {
  const { translate, with: args, extra, ...style } = value;
  if (typeof translate !== "string" || !translate.includes("%") || !Array.isArray(args)) return null;
  delete style.fallback;
  const parts: Json[] = [];
  let cursor = 0;
  let next = 0;
  for (const match of translate.matchAll(FORMAT_SPEC)) {
    const index = match[1] ? Number(match[1]) - 1 : next++;
    parts.push(translate.slice(cursor, match.index).replaceAll("%%", "%"), args[index] ?? "");
    cursor = match.index + match[0].length;
  }
  parts.push(translate.slice(cursor).replaceAll("%%", "%"));
  const children = [...parts.filter((part) => part !== ""), ...(Array.isArray(extra) ? extra : [])];
  return { ...style, text: "", extra: children };
}

function toComponent(value: Json): Component {
  if (Array.isArray(value)) {
    const [first, ...rest] = value.map(toComponent);
    return first ? first.append(...rest) : Component.empty();
  }
  if (!isObject(value)) return Component.text(value === null ? "" : String(value));

  const format = formatString(value);
  if (format) return toComponent(format);

  const { extra, ...own } = value;
  const component = jsonSerializer.deserialize(normalize(own));
  const children = Array.isArray(extra) ? extra.filter((child) => !isBlank(child)).map(toComponent) : [];
  const shadow = readShadow(value.shadow_color);
  if (!shadow) return component.append(...children);
  return Component.empty().shadowColor(shadow).append(component.append(...children));
}

function parseJson(text: string, line?: number): Json {
  try {
    return JSON.parse(text) as Json;
  } catch {
    throw new Error(line ? `Invalid JSON on line ${line}` : "Invalid JSON");
  }
}

function parseEither(text: string, line?: number): Json {
  try {
    return parseJson(text, line);
  } catch (jsonError) {
    try {
      return parseSnbt(text);
    } catch {
      throw jsonError;
    }
  }
}

/** Reads JSON or SNBT: the whole input as one value if it parses, otherwise one value per line. */
function parseValues(input: string): Json[] {
  try {
    return [parseEither(input)];
  } catch {
    return input
      .split(/\r?\n/)
      .map((line, index) => ({ line, number: index + 1 }))
      .filter(({ line }) => line.trim() !== "")
      .map(({ line, number }) => parseEither(line, number));
  }
}

const holdsCompound = (value: Json): boolean => (Array.isArray(value) ? value.some(holdsCompound) : isObject(value));

export function isJsonComponent(input: string): boolean {
  if (!/^\s*[[{]/.test(input)) return false;
  try {
    return parseValues(input).every(holdsCompound);
  } catch {
    return false;
  }
}

function splitLines(values: Json[], arrayAs: JsonImportOptions["arrayAs"]): Json[] {
  const [only] = values;
  if (values.length !== 1 || !Array.isArray(only)) return values;
  const asLines = arrayAs ? arrayAs === "lines" : only[0] !== "";
  return asLines ? only : values;
}

/** Converts JSON components into one MiniMessage line each: one per line of input, or one per element of a list. */
export function jsonToMiniMessage(input: string, options: JsonImportOptions = {}): string {
  return splitLines(parseValues(input), options.arrayAs)
    .map((value) => serialize(toComponent(value)))
    .join("\n");
}

function legacyClick(event: JsonObject): JsonObject {
  const action = String(event.action);
  const field = CLICK_FIELDS[action];
  if (!field) return event;
  return { action, value: String(event[field]) };
}

function legacyHover(event: JsonObject): JsonObject {
  const { action, ...rest } = event;
  if (action === "show_text") return { action, contents: toLegacyDialect(rest.value ?? "") };
  if (action === "show_item") return { action, contents: rest };
  if (action !== "show_entity") return event;
  const contents: JsonObject = { type: rest.id ?? "", id: rest.uuid ?? "" };
  if (rest.name !== undefined) contents.name = toLegacyDialect(rest.name);
  return { action, contents };
}

function toLegacyDialect(value: Json): Json {
  if (Array.isArray(value)) return value.map(toLegacyDialect);
  if (!isObject(value)) return value;
  const out: JsonObject = {};
  for (const [key, child] of Object.entries(value)) {
    if (key === "click_event" && isObject(child)) out.clickEvent = legacyClick(child);
    else if (key === "hover_event" && isObject(child)) out.hoverEvent = legacyHover(child);
    else if (key === "extra" || key === "with" || key === "separator") out[key] = toLegacyDialect(child);
    else out[key] = child;
  }
  return out;
}

/** Converts each MiniMessage line into a JSON component. */
export function miniMessageToJson(input: string, dialect: JsonDialect = "modern"): Json[] {
  return input.split(/\r?\n/).map((line) => {
    const json = jsonSerializer.serialize(miniMessage.deserialize(line)) as Json;
    return dialect === "legacy" ? toLegacyDialect(json) : json;
  });
}
