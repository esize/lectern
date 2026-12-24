import { expect, test } from "vitest"

import { decodeShare, encodeShare, readShareParam, shareUrl } from "./share"

const document = { title: "Wëlcome ✨", source: "<gradient:#ff5555:#55ff55>Hello</gradient>\n%player% {0}" }

test("a document survives the share link round trip", async () => {
  const url = await shareUrl(document, "https://example.test/")
  const encoded = readShareParam(new URL(url).hash)
  expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/)
  expect(await decodeShare(encoded ?? "")).toEqual(document)
})

test("repetitive content is compressed", async () => {
  const source = "<red>line</red>\n".repeat(200)
  expect((await encodeShare({ title: "t", source })).length).toBeLessThan(source.length / 10)
})

test("a damaged link is rejected", async () => {
  await expect(decodeShare("not-a-real-link")).rejects.toThrow()
})

test("no share parameter", () => {
  expect(readShareParam("")).toBeNull()
  expect(readShareParam("#other=1")).toBeNull()
})
