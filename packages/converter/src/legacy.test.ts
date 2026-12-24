import { describe, expect, test } from "vitest";
import { legacyToMiniMessage as convert } from "./legacy";

describe("colour and decoration codes", () => {
  test.each([
    ["&cHello", "<red>Hello</red>"],
    ["§6Gold", "<gold>Gold</gold>"],
    ["\\u00a7aHi", "<green>Hi</green>"],
    ["&C&LHi", "<red><bold>Hi</bold></red>"],
    ["&k1&r &l2&r &m3&r &n4&r &o5", "<obfuscated>1</obfuscated> <bold>2</bold> <strikethrough>3</strikethrough> <underlined>4</underlined> <italic>5</italic>"],
  ])("%s", (input, expected) => expect(convert(input)).toBe(expected));

  test("decorations nest inside the colour they follow", () => {
    expect(convert("&cHello &lWorld &ox &ay")).toBe(
      "<red>Hello <bold>World <italic>x </italic></bold></red><green>y</green>",
    );
  });

  test("a colour code resets decorations", () => {
    expect(convert("&l&cA&aB")).toBe("<red>A</red><green>B</green>");
    expect(convert("&lBold &cred")).toBe("<bold>Bold </bold><red>red</red>");
  });

  test("&r resets colour and decorations without emitting <reset>", () => {
    expect(convert("&c&lA&rB")).toBe("<red><bold>A</bold></red>B");
  });

  test("repeated decoration codes are ignored", () => {
    expect(convert("&l&lA&lB")).toBe("<bold>AB</bold>");
  });

  test("codes with no text after them produce nothing", () => {
    expect(convert("&c&l")).toBe("");
    expect(convert("")).toBe("");
  });
});

describe("hex formats", () => {
  test.each([
    ["&#12AB34Hi", "<#12ab34>Hi</#12ab34>"],
    ["&x&1&2&a&b&3&4Hi", "<#12ab34>Hi</#12ab34>"],
    ["§X§1§2§A§B§3§4Hi", "<#12ab34>Hi</#12ab34>"],
    ["{#12ab34}Hi", "<#12ab34>Hi</#12ab34>"],
  ])("%s", (input, expected) => expect(convert(input)).toBe(expected));

  test("an exact named colour is written by name", () => {
    expect(convert("&#FF5555red")).toBe("<red>red</red>");
  });

  test("<#RRGGBB> is a legacy code only when existing tags are not kept", () => {
    expect(convert("<#12ab34>Hi &lbold")).toBe("<#12ab34>Hi <bold>bold</bold>");
    expect(convert("<#12ab34>Hi &lbold", { keepMiniMessageTags: false })).toBe(
      "<#12ab34>Hi <bold>bold</bold></#12ab34>",
    );
  });

  test("bare #RRGGBB is opt-in and needs exactly six digits", () => {
    expect(convert("#12ab34Hi")).toBe("#12ab34Hi");
    expect(convert("#12ab34Hi #12ab345", { bareHex: true })).toBe("<#12ab34>Hi #12ab345</#12ab34>");
  });
});

describe("ambiguous input", () => {
  test("& plus a valid code is always formatting; anything else is literal", () => {
    expect(convert("Tom &a friend & me &z")).toBe("Tom <green> friend & me &z</green>");
  });

  test("placeholder tokens pass through untouched", () => {
    expect(convert("&a%player_name% has {0} coins")).toBe("<green>%player_name% has {0} coins</green>");
  });

  test("existing MiniMessage tags are kept by default", () => {
    expect(convert("&c<bold>Hi</bold> <player> a < b")).toBe("<red><bold>Hi</bold> <player> a < b</red>");
  });

  test("codes inside a kept tag are left alone", () => {
    expect(convert("&c<click:run_command:'/say &chi'>x</click>")).toBe(
      "<red><click:run_command:'/say &chi'>x</click></red>",
    );
  });

  test("existing tags are escaped when not kept", () => {
    expect(convert("&c<bold>Hi</bold>", { keepMiniMessageTags: false })).toBe("<red>\\<bold>Hi\\</bold></red>");
  });

  test("private-use characters in the input survive tag protection", () => {
    expect(convert("&c\uE000<i>x</i>\uE000")).toBe("<red>\uE000<i>x</i>\uE000</red>");
  });
});

test("each line converts independently", () => {
  expect(convert("&cA\n\n&lB\r\nplain")).toBe("<red>A</red>\n\n<bold>B</bold>\nplain");
});
