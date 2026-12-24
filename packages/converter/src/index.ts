import { isJsonComponent } from "./json";
import { hasLegacyCodes } from "./legacy";

export { legacyToMiniMessage, type LegacyOptions } from "./legacy";
export { jsonToMiniMessage, miniMessageToJson, type Json, type JsonDialect, type JsonImportOptions } from "./json";
export { miniMessage, jsonSerializer, serialize } from "./engine";

export type SourceFormat = "json" | "legacy" | "minimessage";

export function detectFormat(input: string): SourceFormat {
  if (isJsonComponent(input)) return "json";
  if (hasLegacyCodes(input)) return "legacy";
  return "minimessage";
}
export { tokenize, PLACEHOLDER, type Token, type TokenKind } from "./tokens";
export { formatExport, type ExportOptions } from "./export";
export {
  NAMED_COLORS,
  applyPercentPlaceholders,
  placeholderResolver,
  quoteArg,
  tagPair,
  type Placeholder,
} from "./tags";
export { diagnose, TAG_NAMES, type Diagnostic } from "./diagnose";
export { miniMessageWith } from "./engine";
export type { ResourcePacks } from "minimessage-js";
