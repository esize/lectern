import { detectFormat, jsonToMiniMessage, legacyToMiniMessage } from "@lectern/converter"
import { BracesIcon, FileOutputIcon, LinkIcon, SaveIcon } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"

import { AppSidebar } from "@/components/app-sidebar"
import { Choice } from "@/components/choice"
import { Editor, type EditorHandle, type Paste } from "@/components/editor"
import { ExportDialog } from "@/components/export-dialog"
import { PlaceholderSheet } from "@/components/placeholder-sheet"
import { Preview } from "@/components/preview"
import { Toolbar } from "@/components/toolbar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Toaster } from "@/components/ui/sonner"
import { useLibrary } from "@/hooks/use-library"
import type { PreviewContext } from "@/lib/documents"
import { shareUrl } from "@/lib/share"

const CONVERTERS = {
  legacy: { label: "legacy formatting", convert: legacyToMiniMessage },
  json: { label: "a JSON component", convert: jsonToMiniMessage },
}

const LONG_LINK = 8000

const CONTEXT_OPTIONS: { value: PreviewContext; label: string }[] = [
  { value: "chat", label: "Chat" },
  { value: "lore", label: "Item lore" },
  { value: "motd", label: "Server list" },
]

type OpenDialog = { kind: "placeholders" } | { kind: "export"; selection: string | null } | null

export function App() {
  const library = useLibrary()
  const editor = useRef<EditorHandle>(null)
  const [dialog, setDialog] = useState<OpenDialog>(null)
  const { active } = library
  const customTags = new Set(
    active?.placeholders.filter((placeholder) => placeholder.kind !== "percent").map((placeholder) => placeholder.name)
  )

  /** Converts pasted legacy or JSON text in place. Undo, or the toast, brings the original back. */
  function convertPaste(paste: Paste) {
    const format = detectFormat(paste.text)
    if (format === "minimessage") return
    const { label, convert } = CONVERTERS[format]
    try {
      const converted = convert(paste.text)
      if (converted === paste.text || !editor.current?.replacePaste(paste, converted)) return
      const result = { from: paste.from, to: paste.from + converted.length, text: converted }
      toast(`Converted from ${label}`, {
        action: { label: "Keep original", onClick: () => editor.current?.replacePaste(result, paste.text) },
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The pasted text could not be converted.")
    }
  }

  async function copyShareLink() {
    if (!active) return
    try {
      const url = await shareUrl(active, window.location.origin + window.location.pathname)
      await navigator.clipboard.writeText(url)
      toast("Share link copied", {
        description: url.length > LONG_LINK ? "This link is very long and may not open in every app." : undefined,
      })
    } catch {
      toast.error("The share link could not be copied.")
    }
  }

  if (!library.ready) return null

  return (
    <SidebarProvider>
      <AppSidebar library={library} />
      <SidebarInset className="h-svh">
        <header className="flex items-center gap-2 border-b px-3 py-2">
          <SidebarTrigger />
          {active && (
            <>
              <Input
                className="max-w-xs"
                aria-label="Document title"
                value={active.title}
                onChange={(event) => library.update(active.id, { title: event.target.value })}
              />
              {active.unsaved && (
                <>
                  <Badge variant="secondary">Shared copy, not saved</Badge>
                  <Button size="sm" onClick={() => library.keep(active.id)}>
                    <SaveIcon data-icon="inline-start" />
                    Save to library
                  </Button>
                </>
              )}
              <div className="ml-auto flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDialog({ kind: "export", selection: editor.current?.selectedLines() ?? null })}
                >
                  <FileOutputIcon data-icon="inline-start" />
                  Export
                </Button>
                <Button size="sm" variant="outline" onClick={copyShareLink}>
                  <LinkIcon data-icon="inline-start" />
                  Share
                </Button>
              </div>
            </>
          )}
        </header>
        {active ? (
          <div className="grid min-h-0 flex-1 grid-rows-2">
            <section className="flex min-h-0 flex-col border-b" aria-label="Editor">
              <div className="flex items-center gap-3 px-4 pt-2">
                <h2 className="text-xs font-medium text-muted-foreground">MiniMessage</h2>
                <Toolbar onWrap={(open, close) => editor.current?.wrapSelection(open, close)} />
              </div>
              <div className="min-h-0 flex-1 px-2 pb-2">
                <Editor
                  key={active.id}
                  ref={editor}
                  value={active.source}
                  onChange={(source) => library.update(active.id, { source })}
                  onPaste={convertPaste}
                  customTags={customTags}
                />
              </div>
            </section>
            <section className="flex min-h-0 flex-col" aria-label="Preview">
              <div className="flex items-center gap-3 px-4 pt-2">
                <h2 className="text-xs font-medium text-muted-foreground">Preview</h2>
                <Choice
                  aria-label="Preview context"
                  value={active.context}
                  onChange={(context) => library.update(active.id, { context })}
                  options={CONTEXT_OPTIONS}
                />
                <Button size="sm" variant="outline" className="ml-auto" onClick={() => setDialog({ kind: "placeholders" })}>
                  <BracesIcon data-icon="inline-start" />
                  Placeholders
                </Button>
              </div>
              <div className="min-h-0 flex-1 p-2">
                <Preview source={active.source} context={active.context} placeholders={active.placeholders} />
              </div>
            </section>
          </div>
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3">
            <p className="text-sm text-muted-foreground">There are no documents yet.</p>
            <Button onClick={() => library.create()}>New document</Button>
          </div>
        )}
      </SidebarInset>
      {dialog?.kind === "export" && active && (
        <ExportDialog source={active.source} selection={dialog.selection} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === "placeholders" && active && (
        <PlaceholderSheet
          placeholders={active.placeholders}
          onChange={(placeholders) => library.update(active.id, { placeholders })}
          onClose={() => setDialog(null)}
        />
      )}
      <Toaster />
    </SidebarProvider>
  )
}

export default App
