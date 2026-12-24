import { useEffect, useState } from "react"
import { toast } from "sonner"

import {
  asSaved,
  byLastEdited,
  createDocument,
  mergeImported,
  parseLibrary,
  type LecternDocument,
} from "@/lib/documents"
import { decodeShare, readShareParam } from "@/lib/share"
import { deleteDocument, loadDocuments, saveDocument } from "@/lib/storage"

const ACTIVE_KEY = "lectern.active"
const FOLDERS_KEY = "lectern.folders"

/** Folder names kept separately so that a folder with no documents still exists. */
function readFolders(): string[] {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(FOLDERS_KEY) ?? "[]")
    return Array.isArray(stored) ? stored.filter((name) => typeof name === "string") : []
  } catch {
    return []
  }
}

const WELCOME = [
  "<gold><bold>Lectern</bold></gold> <gray>converts legacy codes and previews MiniMessage.",
  "<gradient:#ff5555:#ffaa00:#55ff55>Gradients, </gradient><rainbow>rainbows</rainbow> and <obfuscated>secrets</obfuscated>.",
  "<green>Welcome back, %player_name%!</green> You have <yellow>{0}</yellow> new messages.",
  "<hover:show_text:'<aqua>Hover text'><click:run_command:'/spawn'><underlined>Hover or click me</underlined></click></hover>",
].join("\n")

type Edit = Partial<Pick<LecternDocument, "title" | "source" | "context" | "placeholders">>

async function loadStored(): Promise<LecternDocument[]> {
  try {
    return await loadDocuments()
  } catch {
    toast.error("Saved documents could not be read. Changes may not be kept in this browser.")
    return []
  }
}

async function loadShared(): Promise<LecternDocument | null> {
  const encoded = readShareParam(window.location.hash)
  if (!encoded) return null
  try {
    return { ...createDocument(await decodeShare(encoded)), unsaved: true }
  } catch {
    toast.error("This share link is damaged and could not be opened.")
    return null
  }
}

export function useLibrary() {
  const [loaded, setLoaded] = useState<LecternDocument[] | null>(null)
  const [activeId, setActiveId] = useState(() => localStorage.getItem(ACTIVE_KEY))
  const [storedFolders, setStoredFolders] = useState(readFolders)

  useEffect(() => {
    let cancelled = false
    async function load() {
      const [stored, shared] = await Promise.all([loadStored(), loadShared()])
      if (cancelled) return
      const first = stored.length === 0 && !shared ? [createDocument({ title: "Welcome", source: WELCOME })] : []
      first.forEach((document) => void saveDocument(document))
      setLoaded([...stored, ...first, ...(shared ? [shared] : [])])
      if (shared) setActiveId(shared.id)
    }
    void load()
    return () => {
      cancelled = true
    }
  }, [])

  const documents = byLastEdited(loaded ?? [])
  const active = documents.find((document) => document.id === activeId) ?? documents[0] ?? null
  const find = (id: string) => documents.find((document) => document.id === id)
  const inUse = documents.flatMap((document) => (document.folder ? [document.folder] : []))
  const folders = [...new Set([...storedFolders, ...inUse])].sort((a, b) => a.localeCompare(b))

  function put(document: LecternDocument) {
    setLoaded((current) => [...(current ?? []).filter((other) => other.id !== document.id), document])
    if (!document.unsaved) void saveDocument(document)
  }

  function select(id: string) {
    setActiveId(id)
    localStorage.setItem(ACTIVE_KEY, id)
  }

  function create(seed?: Parameters<typeof createDocument>[0]) {
    const document = createDocument(seed)
    put(document)
    select(document.id)
  }

  function update(id: string, edit: Edit) {
    const document = find(id)
    if (document) put({ ...document, ...edit, updatedAt: Date.now() })
  }

  function duplicate(id: string) {
    const document = find(id)
    if (!document) return
    const { title, source, context, placeholders, folder } = document
    create({ title: `${title} copy`, source, context, placeholders, folder })
  }

  function remove(id: string) {
    setLoaded((current) => (current ?? []).filter((document) => document.id !== id))
    void deleteDocument(id)
  }

  function saveFolders(names: string[]) {
    const unique = [...new Set(names)]
    setStoredFolders(unique)
    localStorage.setItem(FOLDERS_KEY, JSON.stringify(unique))
  }

  function createFolder(): string {
    let name = "New folder"
    for (let count = 2; folders.includes(name); count++) name = `New folder ${count}`
    saveFolders([...storedFolders, name])
    return name
  }

  /** Puts a document in a folder, or takes it out of one. This does not count as an edit. */
  function move(id: string, folder: string | null) {
    const document = find(id)
    if (document) put({ ...document, folder: folder ?? undefined })
  }

  function moveAll(from: string, to: string | null) {
    documents.filter((document) => document.folder === from).forEach((document) => move(document.id, to))
  }

  /** Renaming to the name of another folder merges the two. */
  function renameFolder(from: string, to: string) {
    const name = to.trim()
    if (!name || name === from) return
    saveFolders(storedFolders.map((folder) => (folder === from ? name : folder)).concat(name))
    moveAll(from, name)
  }

  /** Removes the folder and keeps its documents, which go back to the top of the list. */
  function removeFolder(name: string) {
    saveFolders(storedFolders.filter((folder) => folder !== name))
    moveAll(name, null)
  }

  /** Moves a document opened from a share link into the library. */
  function keep(id: string) {
    const document = find(id)
    if (!document) return
    put(asSaved(document))
    select(id)
    window.history.replaceState(null, "", window.location.pathname + window.location.search)
  }

  function importLibrary(text: string): number {
    const added = mergeImported(documents, parseLibrary(text))
    added.forEach(put)
    return added.length
  }

  return {
    ready: loaded !== null,
    documents,
    folders,
    active,
    select,
    create,
    update,
    duplicate,
    remove,
    keep,
    importLibrary,
    createFolder,
    renameFolder,
    removeFolder,
    move,
  }
}

export type Library = ReturnType<typeof useLibrary>
