import type { Placeholder } from "@lectern/converter"

export const CONTEXTS = ["chat", "lore", "motd"] as const
export type PreviewContext = (typeof CONTEXTS)[number]

export interface LecternDocument {
  id: string
  title: string
  source: string
  context: PreviewContext
  placeholders: Placeholder[]
  /** The name of the sidebar folder holding this document, if any. */
  folder?: string
  createdAt: number
  updatedAt: number
  /** Held in memory only, such as a document opened from a share link. */
  unsaved?: boolean
}

type Seed = Partial<Omit<LecternDocument, "id" | "createdAt" | "updatedAt">>

export function createDocument(seed: Seed = {}): LecternDocument {
  const now = Date.now()
  return {
    title: "Untitled",
    source: "",
    context: "chat",
    placeholders: [],
    ...seed,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  }
}

export function asSaved(document: LecternDocument): LecternDocument {
  const saved = { ...document }
  delete saved.unsaved
  return saved
}

export function serializeLibrary(documents: LecternDocument[]): string {
  return JSON.stringify({ app: "lectern", version: 1, documents: documents.map(asSaved) }, null, 2)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function readPlaceholders(value: unknown): Placeholder[] {
  if (!Array.isArray(value)) return []
  return value.flatMap((entry: unknown) => {
    if (!isRecord(entry) || typeof entry.name !== "string" || typeof entry.value !== "string") return []
    const kind = entry.kind === "percent" ? "percent" : "tag"
    return [{ name: entry.name, value: entry.value, parsed: entry.parsed === true, kind }]
  })
}

function readDocument(value: unknown): LecternDocument {
  if (!isRecord(value) || typeof value.title !== "string" || typeof value.source !== "string") {
    throw new Error("The file contains an entry that is not a Lectern document.")
  }
  const fresh = createDocument({ title: value.title, source: value.source })
  const context = CONTEXTS.find((candidate) => candidate === value.context)
  return {
    ...fresh,
    id: typeof value.id === "string" ? value.id : fresh.id,
    context: context ?? fresh.context,
    placeholders: readPlaceholders(value.placeholders),
    ...(typeof value.folder === "string" && value.folder ? { folder: value.folder } : {}),
    createdAt: typeof value.createdAt === "number" ? value.createdAt : fresh.createdAt,
    updatedAt: typeof value.updatedAt === "number" ? value.updatedAt : fresh.updatedAt,
  }
}

export function parseLibrary(text: string): LecternDocument[] {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error("The file is not valid JSON.")
  }
  if (!isRecord(parsed) || parsed.app !== "lectern" || !Array.isArray(parsed.documents)) {
    throw new Error("The file is not a Lectern library export.")
  }
  return parsed.documents.map(readDocument)
}

/** Picks the incoming documents to add. Nothing existing is overwritten: an exact copy is skipped, a changed one gets a new id. */
export function mergeImported(existing: LecternDocument[], incoming: LecternDocument[]): LecternDocument[] {
  const byId = new Map(existing.map((document) => [document.id, document]))
  return incoming.flatMap((document) => {
    const current = byId.get(document.id)
    if (!current) return [document]
    if (current.updatedAt === document.updatedAt && current.source === document.source) return []
    return [{ ...document, id: crypto.randomUUID() }]
  })
}

export function byLastEdited(documents: LecternDocument[]): LecternDocument[] {
  return [...documents].sort((a, b) => b.updatedAt - a.updatedAt)
}
