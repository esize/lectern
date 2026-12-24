import { describe, expect, test } from "vitest";
import { detectFormat } from "./index";
import { jsonToMiniMessage as fromJson, miniMessageToJson as toJson } from "./json";

describe("JSON import", () => {
  test("named and hex colours with decorations", () => {
    expect(fromJson('{"text":"a","color":"red","bold":true}')).toBe("<bold><red>a</red></bold>");
    expect(fromJson('{"text":"a","color":"#12AB34","italic":false}')).toBe("<!italic><#12ab34>a</#12ab34></!italic>");
  });

  test("extra children", () => {
    expect(fromJson('{"text":"","extra":[{"text":"a","color":"gold"},"b"]}')).toBe("<gold>a</gold>b");
  });

  test("an array starting with an empty string is one component", () => {
    expect(fromJson('["",{"text":"a","color":"red"},"b"]')).toBe("<red>a</red>b");
  });

  test("any other array is a list of lines, unless told otherwise", () => {
    const lore = '[{"text":"Line 1","color":"gray"},{"text":"Line 2"}]';
    expect(fromJson(lore)).toBe("<gray>Line 1</gray>\nLine 2");
    expect(fromJson(lore, { arrayAs: "component" })).toBe("<gray>Line 1Line 2</gray>");
    expect(fromJson('["",{"text":"a"}]', { arrayAs: "lines" })).toBe("\na");
  });

  test("a line break inside a component becomes a newline tag", () => {
    expect(fromJson('{"text":"one\\ntwo","color":"red"}')).toBe("<red>one<newline>two</red>");
  });

  test("a component with only styling and children is accepted", () => {
    expect(fromJson('{"color":"red","extra":[{"text":"a"}]}')).toBe("<red>a</red>");
    expect(fromJson('{"extra":["a","b"]}')).toBe("ab");
  });

  test("grey spellings and numeric booleans are understood", () => {
    expect(fromJson('{"text":"a","color":"dark_grey","bold":1}')).toBe("<bold><dark_gray>a</dark_gray></bold>");
  });

  test("modern click and hover events", () => {
    const input = '{"text":"a","click_event":{"action":"open_url","url":"https://x.y"},"hover_event":{"action":"show_text","value":{"text":"tip","color":"green"}}}';
    expect(fromJson(input)).toBe("<click:open_url:'https://x.y'><hover:show_text:'<green>tip</green>'>a</hover></click>");
  });

  test("pre-1.21.5 click and hover events", () => {
    const input = '{"text":"a","clickEvent":{"action":"run_command","value":"/hi"},"hoverEvent":{"action":"show_text","contents":{"text":"tip","color":"green"}}}';
    expect(fromJson(input)).toBe("<click:run_command:'/hi'><hover:show_text:'<green>tip</green>'>a</hover></click>");
    expect(fromJson('{"text":"a","hoverEvent":{"action":"show_text","value":"tip"}}')).toBe("<hover:show_text:tip>a</hover>");
  });

  test("pre-1.21.5 item and entity hovers", () => {
    expect(fromJson('{"text":"a","hoverEvent":{"action":"show_item","contents":{"id":"minecraft:stone","count":2}}}')).toBe(
      "<hover:show_item:stone:2>a</hover>",
    );
    const entity = '{"text":"a","hoverEvent":{"action":"show_entity","contents":{"type":"minecraft:pig","id":"00000000-0000-0000-0000-000000000001","name":{"text":"Pig"}}}}';
    expect(fromJson(entity)).toBe(
      "<hover:show_entity:'minecraft:pig':00000000-0000-0000-0000-000000000001:Pig>a</hover>",
    );
  });

  test("shadow colour as ARGB int or RGBA floats", () => {
    expect(fromJson('{"text":"a","color":"red","shadow_color":-16777216}')).toBe("<shadow:#000000ff><red>a</red></shadow>");
    expect(fromJson('{"text":"a","shadow_color":[1,0,0,0.5]}')).toBe("<shadow:#ff000080>a</shadow>");
  });

  test("command arguments are quoted so the output parses back", () => {
    expect(fromJson('{"text":"a","click_event":{"action":"suggest_command","command":"/msg "}}')).toBe(
      "<click:suggest_command:'/msg '>a</click>",
    );
    expect(fromJson('{"text":"a /b","insertion":"/b"}')).toBe("<insert:'/b'>a /b</insert>");
    expect(fromJson('{"text":"a","click_event":{"action":"copy_to_clipboard","value":"x/"}}')).toBe(
      "<click:copy_to_clipboard:'x/'>a</click>",
    );
  });

  test("unknown keys and colours are dropped; literal tags are escaped", () => {
    expect(fromJson('{"text":"a","weird":1,"color":"nope"}')).toBe("a");
    expect(fromJson('{"text":"plain <red>"}')).toBe("plain \\<red>");
  });

  test("one component per line", () => {
    expect(fromJson('{"text":"a"}\n\n{"text":"b","color":"#ff0000"}')).toBe("a\n<#ff0000>b</#ff0000>");
  });

  test("invalid JSON reports the line", () => {
    expect(() => fromJson('{"text":"a"}\n{nope')).toThrow("Invalid JSON on line 2");
  });
});

describe("SNBT and server output", () => {
  test("SNBT components are read like JSON", () => {
    expect(fromJson(`{color: "red", extra: [{bold: 1b, text: "G"}, " ok"], text: ""}`)).toBe(
      "<red><bold>G</bold> ok</red>",
    );
    expect(detectFormat(`{bold: 1b, text: "G"}`)).toBe("json");
  });

  test("a %s format string is replaced by its arguments", () => {
    expect(fromJson(`{translate: "%s: %s", with: [{text: "Steve", color: "gold"}, "hi"], color: "gray"}`)).toBe(
      "<gray><gold>Steve</gold>: hi</gray>",
    );
    expect(fromJson('{"translate":"%2$s %1$s","with":["a","b"]}')).toBe("b a");
  });

  test("a real translation key stays a lang tag", () => {
    expect(fromJson('{"translate":"block.minecraft.stone"}')).toBe("<lang:block.minecraft.stone/>");
  });

  test("empty parts and server-only click callbacks are dropped", () => {
    const input = `{extra: [{click_event: {command: "/x", action: "suggest_command"}, text: ""}, {click_event: {payload: {id: [I; 1, 2]}, action: "custom", id: "paper:click_callback"}, text: "x"}], text: ""}`;
    expect(fromJson(input)).toBe("x");
  });

  test("bracketed chat prefixes are not mistaken for SNBT", () => {
    expect(detectFormat("[Admin] hi")).toBe("minimessage");
    expect(detectFormat("[Admin]")).toBe("minimessage");
    expect(detectFormat("{player} joined {0}")).toBe("minimessage");
  });
});

describe("JSON export", () => {
  const source = "<red><click:run_command:'/x'><hover:show_text:'<green>tip'>there</hover></click></red>\n<hover:show_item:stone:3>i</hover>";

  test("modern dialect, one component per line", () => {
    expect(toJson(source)).toEqual([
      {
        color: "red",
        text: "there",
        click_event: { action: "run_command", command: "/x" },
        hover_event: { action: "show_text", value: { color: "green", text: "tip" } },
      },
      { text: "i", hover_event: { action: "show_item", id: "minecraft:stone", count: 3 } },
    ]);
  });

  test("pre-1.21.5 dialect", () => {
    expect(toJson(source, "legacy")).toEqual([
      {
        color: "red",
        text: "there",
        clickEvent: { action: "run_command", value: "/x" },
        hoverEvent: { action: "show_text", contents: { color: "green", text: "tip" } },
      },
      { text: "i", hoverEvent: { action: "show_item", contents: { id: "minecraft:stone", count: 3 } } },
    ]);
  });

  test.each(["modern", "legacy"] as const)("%s export re-imports to the same MiniMessage", (dialect) => {
    const lines = toJson(source, dialect).map((value) => JSON.stringify(value)).join("\n");
    expect(toJson(fromJson(lines))).toEqual(toJson(source));
    expect(toJson(fromJson(JSON.stringify(toJson(source, dialect))))).toEqual(toJson(source));
  });
});

test("detectFormat", () => {
  expect(detectFormat("&cHi")).toBe("legacy");
  expect(detectFormat('{"text":"a"}')).toBe("json");
  expect(detectFormat("[Server] hi")).toBe("minimessage");
  expect(detectFormat("<red>hi")).toBe("minimessage");
  expect(detectFormat("a & b")).toBe("minimessage");
});
