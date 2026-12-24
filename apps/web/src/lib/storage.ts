import { createStore, del, set, values } from "idb-keyval"

import type { LecternDocument } from "./documents"

const store = createStore("lectern", "documents")

/** Documents saved before placeholders became a list stored them as an empty object. */
const upgrade = (document: LecternDocument): LecternDocument =>
  Array.isArray(document.placeholders) ? document : { ...document, placeholders: [] }

export const loadDocuments = async () => (await values<LecternDocument>(store)).map(upgrade)
export const saveDocument = (document: LecternDocument) => set(document.id, document, store)
export const deleteDocument = (id: string) => del(id, store)
