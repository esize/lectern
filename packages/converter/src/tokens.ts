import { miniMessage } from "./engine";

export type TokenKind = "punctuation" | "tag-name" | "tag-arg" | "placeholder";

export interface Token {
  from: number;
  to: number;
  kind: TokenKind;
}

/** `%placeholder%` and `{0}` tokens, which plugins substitute before MiniMessage is parsed. */
export const PLACEHOLDER = /%[A-Za-z0-9_.:-]+%|\{\d+\}/g;

function placeholders(text: string, offset: number): Token[] {
  return [...text.matchAll(PLACEHOLDER)].map((match) => ({
    from: offset + match.index,
    to: offset + match.index + match[0].length,
    kind: "placeholder",
  }));
}

/** Syntax tokens for one line of MiniMessage, in source order. Plain text is not reported. */
export function tokenize(line: string): Token[] {
  return miniMessage.highlight(line).flatMap((span): Token[] => {
    if (span.kind === "text") return placeholders(line.slice(span.start, span.end), span.start);
    return [{ from: span.start, to: span.end, kind: span.kind }];
  });
}
