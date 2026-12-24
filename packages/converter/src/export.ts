import { miniMessageToJson, type JsonDialect } from "./json";

export type ExportOptions =
  | { format: "minimessage" }
  | { format: "json"; dialect: JsonDialect; shape: "lines" | "array" }
  | { format: "yaml"; shape: "strings" | "list" };

const yamlQuote = (line: string) => `'${line.replaceAll("'", "''")}'`;

/** Formats MiniMessage lines for pasting into another tool or a config file. */
export function formatExport(source: string, options: ExportOptions): string {
  if (options.format === "minimessage") return source;
  if (options.format === "yaml") {
    const prefix = options.shape === "list" ? "- " : "";
    return source
      .split(/\r?\n/)
      .map((line) => prefix + yamlQuote(line))
      .join("\n");
  }
  const components = miniMessageToJson(source, options.dialect);
  if (options.shape === "array") return JSON.stringify(components, null, 2);
  return components.map((component) => JSON.stringify(component)).join("\n");
}
