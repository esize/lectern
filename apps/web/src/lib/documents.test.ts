import { expect, test } from "vitest"

import { createDocument, mergeImported, parseLibrary, serializeLibrary } from "./documents"

test("a library survives export and import", () => {
  const documents = [createDocument({ title: "A", source: "<red>a", context: "lore", placeholders: [
      { name: "player", value: "Steve", parsed: false, kind: "tag" },
      { name: "player_name", value: "Steve", parsed: true, kind: "percent" },
    ],
   })]
  expect(parseLibrary(serializeLibrary(documents))).toEqual(documents)
})

test("a document keeps its folder", () => {
  const documents = [createDocument({ title: "A", folder: "Welcome messages" })]
  expect(parseLibrary(serializeLibrary(documents))[0]?.folder).toBe("Welcome messages")
})

test("the unsaved flag is not exported", () => {
  const text = serializeLibrary([{ ...createDocument(), unsaved: true }])
  expect(text).not.toContain("unsaved")
})

test("missing optional fields are filled in", () => {
  const [document] = parseLibrary('{"app":"lectern","version":1,"documents":[{"title":"A","source":"x","context":"nope"}]}')
  expect(document).toMatchObject({ title: "A", source: "x", context: "chat", placeholders: [] })
  expect(document?.id).toBeTypeOf("string")
})

test.each([
  ["not json", "The file is not valid JSON."],
  ['{"documents":[]}', "The file is not a Lectern library export."],
  ['{"app":"lectern","documents":[{"title":1}]}', "The file contains an entry that is not a Lectern document."],
])("rejects %s", (text, message) => {
  expect(() => parseLibrary(text)).toThrow(message)
})

test("merging never overwrites an existing document", () => {
  const same = createDocument({ title: "Same" })
  const changed = createDocument({ title: "Changed", source: "old" })
  const added = createDocument({ title: "New" })
  const incoming = [same, { ...changed, source: "new", updatedAt: changed.updatedAt + 1 }, added]

  const merged = mergeImported([same, changed], incoming)

  expect(merged.map((document) => document.title)).toEqual(["Changed", "New"])
  expect(merged[0]?.id).not.toBe(changed.id)
  expect(merged[1]?.id).toBe(added.id)
})
