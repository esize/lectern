import type { Json } from "./json";

const NUMBER = /^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?[bslfd]?$/i;
const BARE = /[A-Za-z0-9._+-]/;
const ESCAPES: Record<string, string> = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", s: " " };

/**
 * Parses SNBT, the text form of NBT that Minecraft prints for components since 1.21.5: keys need no quotes, numbers
 * may carry a type suffix such as `1b`, and typed arrays look like `[I; 1, 2]`. Type information is discarded.
 */
export function parseSnbt(input: string): Json {
  let at = 0;

  const fail = (expected: string): never => {
    throw new Error(`Invalid SNBT: expected ${expected} at position ${at}`);
  };
  const skipSpace = () => {
    while (/\s/.test(input[at] ?? "")) at++;
  };
  const take = (char: string) => {
    skipSpace();
    if (input[at] !== char) return false;
    at++;
    return true;
  };

  function quoted(quote: string): string {
    let out = "";
    for (at++; at < input.length; at++) {
      const char = input[at] as string;
      if (char === quote) {
        at++;
        return out;
      }
      if (char !== "\\") {
        out += char;
        continue;
      }
      const escaped = input[++at] ?? "";
      if (escaped === "u") {
        out += String.fromCharCode(parseInt(input.slice(at + 1, at + 5), 16));
        at += 4;
      } else out += ESCAPES[escaped] ?? escaped;
    }
    return fail(`closing ${quote}`);
  }

  function bare(): string {
    const start = at;
    while (BARE.test(input[at] ?? "")) at++;
    return at === start ? fail("a value") : input.slice(start, at);
  }

  function text(): { value: string; wasQuoted: boolean } {
    skipSpace();
    const char = input[at];
    if (char === '"' || char === "'") return { value: quoted(char), wasQuoted: true };
    return { value: bare(), wasQuoted: false };
  }

  function items<T>(close: string, item: () => T): T[] {
    const out: T[] = [];
    while (!take(close)) {
      out.push(item());
      if (!take(",") && input[at] !== close) fail(`, or ${close}`);
    }
    return out;
  }

  function value(): Json {
    if (take("{")) {
      return Object.fromEntries(
        items("}", (): [string, Json] => {
          const key = text().value;
          if (!take(":")) fail(":");
          return [key, value()];
        }),
      );
    }
    if (take("[")) {
      if (/^[BIL]\s*;/.test(input.slice(at))) at = input.indexOf(";", at) + 1;
      return items("]", value);
    }
    const token = text();
    if (token.wasQuoted) return token.value;
    if (NUMBER.test(token.value)) return parseFloat(token.value);
    if (token.value === "true" || token.value === "false") return token.value === "true";
    return token.value;
  }

  const result = value();
  skipSpace();
  return at === input.length ? result : fail("the end of the input");
}
