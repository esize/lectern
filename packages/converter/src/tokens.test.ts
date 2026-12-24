import { expect, test } from "vitest";
import { tokenize } from "./tokens";

const kinds = (line: string) => tokenize(line).map((token) => [line.slice(token.from, token.to), token.kind]);

test("tags are split into punctuation, name and arguments", () => {
  expect(kinds("<click:open_url:'https://x.y'>a</click>")).toEqual([
    ["<", "punctuation"],
    ["click", "tag-name"],
    [":", "punctuation"],
    ["open_url", "tag-arg"],
    [":", "punctuation"],
    ["'https://x.y'", "tag-arg"],
    [">", "punctuation"],
    ["</", "punctuation"],
    ["click", "tag-name"],
    [">", "punctuation"],
  ]);
});

test("placeholder tokens are found in plain text only", () => {
  expect(kinds("<red>%player_name% has {0} and 50% off</red>").filter(([, kind]) => kind === "placeholder")).toEqual([
    ["%player_name%", "placeholder"],
    ["{0}", "placeholder"],
  ]);
});

test("plain text produces no tokens", () => {
  expect(tokenize("just text")).toEqual([]);
});
