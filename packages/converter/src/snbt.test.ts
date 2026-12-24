import { expect, test } from "vitest";
import { parseSnbt } from "./snbt";

test("unquoted keys, suffixed numbers and typed arrays", () => {
  expect(parseSnbt(`{bold: 1b, count: 3s, ratio: 0.5f, id: [I; 1, -2], text: "a", flag: true, name: steve}`)).toEqual({
    bold: 1,
    count: 3,
    ratio: 0.5,
    id: [1, -2],
    text: "a",
    flag: true,
    name: "steve",
  });
});

test("quoted strings with either quote and escapes", () => {
  expect(parseSnbt(String.raw`["it's", 'say "hi"', "a\nb\\c", "\u00e9", "1b"]`)).toEqual([
    "it's",
    'say "hi"',
    "a\nb\\c",
    "é",
    "1b",
  ]);
});

test("nesting, empty containers and trailing commas", () => {
  expect(parseSnbt(`{a: [], b: {}, c: [{d: 1,},],}`)).toEqual({ a: [], b: {}, c: [{ d: 1 }] });
});

test.each(["{a}", "{a: }", "[1, 2", '{a: "b', "{a: 1} extra", ""])("rejects %s", (input) => {
  expect(() => parseSnbt(input)).toThrow("Invalid SNBT");
});
