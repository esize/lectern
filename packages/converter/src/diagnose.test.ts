import { expect, test } from "vitest";
import { diagnose, TAG_NAMES } from "./diagnose";
import { miniMessage } from "./engine";

const report = (line: string, ignore?: Set<string>) =>
  diagnose(line, ignore).map((found) => [line.slice(found.from, found.to), found.severity]);

test("well-formed input has no diagnostics", () => {
  expect(report("<red><bold>Hi</bold></red> a < b <newline>next <lang:block.minecraft.stone/>")).toEqual([]);
});

test("an unclosed tag is a hint", () => {
  expect(report("<red>Hi <bold>there</bold>")).toEqual([["<red", "hint"]]);
});

test("unknown and dangling tags are warnings", () => {
  expect(report("<nope>Hi</bold> \\<escaped>")).toEqual([
    ["<nope>", "warning"],
    ["</bold>", "warning"],
  ]);
});

test("custom placeholder names are not reported", () => {
  expect(report("<player> joined", new Set(["player"]))).toEqual([]);
});

test("every suggested tag name is one the engine knows", () => {
  const unknown = TAG_NAMES.filter((name) => !miniMessage.tags().has(name));
  expect(unknown).toEqual([]);
});
