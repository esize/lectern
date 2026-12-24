import { expect, test } from "vitest";
import { miniMessage } from "./engine";
import { miniMessageToJson } from "./json";
import { NAMED_COLORS, applyPercentPlaceholders, placeholderResolver, quoteArg, tagPair, type Placeholder } from "./tags";

test("there are sixteen named colours", () => {
  expect(NAMED_COLORS).toHaveLength(16);
  expect(NAMED_COLORS).toContainEqual({ name: "red", hex: "#ff5555" });
});

test("simple arguments are left bare and others are quoted", () => {
  expect(quoteArg("#ff5555")).toBe("#ff5555");
  expect(quoteArg("/spawn")).toBe("'/spawn'");
  expect(quoteArg("it's")).toBe('"it\'s"');
  expect(quoteArg("")).toBe("''");
});

test.each(["/say hi", "https://example.test/a?b=1", "it's", 'say "hi"', "it's \"both\""])(
  "a click value of %s survives being written and parsed",
  (value) => {
    const [open, close] = tagPair("click", "run_command", value);
    expect(miniMessageToJson(`${open}x${close}`)).toEqual([
      { text: "x", click_event: { action: "run_command", command: value } },
    ]);
  },
);

test("placeholders insert plain text or parsed MiniMessage", () => {
  const resolver = placeholderResolver([
    { name: "player", value: "<b>Steve", parsed: false },
    { name: "rank", value: "<red>Admin</red>", parsed: true },
    { name: "Not Valid", value: "x", parsed: false },
  ]);
  const html = miniMessage.toHTML(miniMessage.deserialize("<rank> <player> <unknown>", resolver));
  expect(html).toContain("&lt;b&gt;Steve");
  expect(html).toContain("Admin");
  expect(html).not.toContain("&lt;red&gt;");
  expect(html).toContain("&lt;unknown&gt;");
});

test("percent placeholders are substituted before parsing", () => {
  const placeholders: Placeholder[] = [
    { name: "player_name", value: "Steve", parsed: false, kind: "percent" },
    { name: "vault_prefix", value: "<red>[Admin]</red>", parsed: true, kind: "percent" },
    { name: "raw", value: "<b>x", parsed: false, kind: "percent" },
    { name: "tagged", value: "no", parsed: false },
  ];
  const apply = (line: string) => applyPercentPlaceholders(line, placeholders);

  expect(apply("%vault_prefix% %PLAYER_NAME%: {0} %unknown% 50% off")).toBe(
    "<red>[Admin]</red> Steve: {0} %unknown% 50% off",
  );
  expect(apply("%raw%")).toBe("\\<b>x");
  expect(apply("%tagged%")).toBe("%tagged%");
  expect(apply("<click:run_command:'/msg %player_name%'>x</click>")).toBe("<click:run_command:'/msg Steve'>x</click>");
});

test("percent placeholders are not registered as tags", () => {
  const resolver = placeholderResolver([{ name: "player", value: "Steve", parsed: false, kind: "percent" }]);
  expect(resolver.has("player")).toBe(false);
});
