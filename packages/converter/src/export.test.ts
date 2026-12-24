import { expect, test } from "vitest";
import { formatExport } from "./export";

const source = "<red>it's</red>\nplain";

test("minimessage is returned unchanged", () => {
  expect(formatExport(source, { format: "minimessage" })).toBe(source);
});

test("yaml quotes each line and doubles single quotes", () => {
  expect(formatExport(source, { format: "yaml", shape: "strings" })).toBe("'<red>it''s</red>'\n'plain'");
  expect(formatExport(source, { format: "yaml", shape: "list" })).toBe("- '<red>it''s</red>'\n- 'plain'");
});

test("json as one component per line or as an array", () => {
  expect(formatExport(source, { format: "json", dialect: "modern", shape: "lines" })).toBe(
    '{"color":"red","text":"it\'s"}\n"plain"',
  );
  expect(JSON.parse(formatExport(source, { format: "json", dialect: "modern", shape: "array" }))).toEqual([
    { color: "red", text: "it's" },
    "plain",
  ]);
});
