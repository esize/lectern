import {
  ChevronRightIcon,
  CopyIcon,
  DownloadIcon,
  FileDownIcon,
  FilePlusIcon,
  FolderIcon,
  FolderInputIcon,
  FolderMinusIcon,
  FolderPlusIcon,
  InfoIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  Trash2Icon,
  UploadIcon,
} from "lucide-react"
import { useRef, useState, type ChangeEvent, type DragEvent } from "react"
import { toast } from "sonner"

import { AboutDialog } from "@/components/about-dialog"
import { ActionItems, type Action } from "@/components/action-menu"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from "@/components/ui/context-menu"
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupAction,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInput,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import type { Library } from "@/hooks/use-library"
import { serializeLibrary, type LecternDocument } from "@/lib/documents"
import { downloadText } from "@/lib/download"

const DRAG_TYPE = "application/x-lectern-document"

const fileName = (title: string) =>
  `${title.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "") || "document"}.lectern.json`

export function AppSidebar({ library }: { library: Library }) {
  const [query, setQuery] = useState("")
  const [deleting, setDeleting] = useState<LecternDocument | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [renamingFolder, setRenamingFolder] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const [dropTarget, setDropTarget] = useState<{
    folder: string | null
  } | null>(null)
  const [aboutOpen, setAboutOpen] = useState(false)
  const renameRequested = useRef(false)
  const filePicker = useRef<HTMLInputElement>(null)

  const matches = library.documents.filter((document) =>
    document.title.toLowerCase().includes(query.toLowerCase())
  )
  const saved = library.documents.filter((document) => !document.unsaved)
  const loose = matches.filter((document) => !document.folder)
  const shownFolders = library.folders.filter(
    (folder) => !query || matches.some((document) => document.folder === folder)
  )

  function startRename(id: string) {
    renameRequested.current = true
    setRenaming(id)
  }

  function finishRename(id: string, title: string | null) {
    renameRequested.current = false
    setRenaming(null)
    if (title !== null)
      library.update(id, { title: title.trim() || "Untitled" })
  }

  function startFolderRename(folder: string) {
    renameRequested.current = true
    setRenamingFolder(folder)
  }

  function finishFolderRename(folder: string, name: string | null) {
    renameRequested.current = false
    setRenamingFolder(null)
    if (name !== null) library.renameFolder(folder, name)
  }

  function moveToNewFolder(id: string) {
    const folder = library.createFolder()
    library.move(id, folder)
    startFolderRename(folder)
  }

  /** Props that let a sidebar group accept a dragged document. A null folder is the unfiled list. */
  const dropZone = (folder: string | null) => ({
    "data-drop-target": dropTarget !== null && dropTarget.folder === folder,
    onDragOver(event: DragEvent<HTMLElement>) {
      if (!event.dataTransfer.types.includes(DRAG_TYPE)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = "move"
      if (dropTarget?.folder !== folder || dropTarget === null)
        setDropTarget({ folder })
    },
    onDragLeave(event: DragEvent<HTMLElement>) {
      if (!event.currentTarget.contains(event.relatedTarget as Node | null))
        setDropTarget(null)
    },
    onDrop(event: DragEvent<HTMLElement>) {
      event.preventDefault()
      const id = event.dataTransfer.getData(DRAG_TYPE)
      if (id) library.move(id, folder)
      setDropTarget(null)
      setDragging(false)
    },
  })

  async function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    try {
      const count = library.importLibrary(await file.text())
      toast(
        count === 0
          ? "Nothing new to import"
          : `Imported ${count} document${count === 1 ? "" : "s"}`
      )
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : "The file could not be imported."
      )
    }
  }

  const keepFocusForRename = () => !renameRequested.current

  const documentActions = (document: LecternDocument): Action[] => [
    {
      label: "Rename",
      icon: PencilIcon,
      onSelect: () => startRename(document.id),
    },
    {
      label: "Duplicate",
      icon: CopyIcon,
      onSelect: () => library.duplicate(document.id),
    },
    {
      label: "Move to",
      icon: FolderInputIcon,
      children: [
        ...(document.folder
          ? [
              {
                label: "No folder",
                onSelect: () => library.move(document.id, null),
              },
            ]
          : []),
        ...library.folders
          .filter((folder) => folder !== document.folder)
          .map((folder) => ({
            label: folder,
            icon: FolderIcon,
            onSelect: () => library.move(document.id, folder),
          })),
        {
          label: "New folder",
          icon: FolderPlusIcon,
          onSelect: () => moveToNewFolder(document.id),
        },
      ],
    },
    {
      label: "Export file",
      icon: FileDownIcon,
      onSelect: () =>
        downloadText(fileName(document.title), serializeLibrary([document])),
    },
    {
      label: "Delete",
      icon: Trash2Icon,
      onSelect: () => setDeleting(document),
      separated: true,
      destructive: true,
    },
  ]

  const folderActions = (folder: string): Action[] => [
    {
      label: "New document here",
      icon: FilePlusIcon,
      onSelect: () => library.create({ folder }),
    },
    {
      label: "Rename",
      icon: PencilIcon,
      onSelect: () => startFolderRename(folder),
    },
    {
      label: "Remove folder, keep documents",
      icon: FolderMinusIcon,
      onSelect: () => library.removeFolder(folder),
      separated: true,
    },
  ]

  const backgroundActions: Action[] = [
    { label: "New document", icon: PlusIcon, onSelect: () => library.create() },
    {
      label: "New folder",
      icon: FolderPlusIcon,
      onSelect: () => startFolderRename(library.createFolder()),
    },
  ]

  const renderDocument = (document: LecternDocument) => (
    <ContextMenu key={document.id}>
      <SidebarMenuItem
        draggable={renaming !== document.id}
        onDragStart={(event) => {
          event.dataTransfer.setData(DRAG_TYPE, document.id)
          event.dataTransfer.effectAllowed = "move"
          setDragging(true)
        }}
        onDragEnd={() => {
          setDragging(false)
          setDropTarget(null)
        }}
      >
        <ContextMenuTrigger className="[&_input]:select-text" render={<div />}>
          {renaming === document.id ? (
            <SidebarInput
              autoFocus
              aria-label="Document title"
              defaultValue={document.title}
              onFocus={(event) => event.target.select()}
              onBlur={(event) => finishRename(document.id, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter")
                  finishRename(document.id, event.currentTarget.value)
                if (event.key === "Escape") finishRename(document.id, null)
              }}
            />
          ) : (
            <SidebarMenuButton
              isActive={document.id === library.active?.id}
              onClick={() => library.select(document.id)}
              onDoubleClick={() => startRename(document.id)}
            >
              <span className="truncate">{document.title || "Untitled"}</span>
              {document.unsaved && <Badge variant="secondary">Unsaved</Badge>}
            </SidebarMenuButton>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuAction
                  showOnHover
                  aria-label={`Actions for ${document.title}`}
                />
              }
            >
              <MoreHorizontalIcon />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" finalFocus={keepFocusForRename}>
              <ActionItems
                actions={documentActions(document)}
                kind="dropdown"
              />
            </DropdownMenuContent>
          </DropdownMenu>
        </ContextMenuTrigger>
        <ContextMenuContent finalFocus={keepFocusForRename}>
          <ActionItems actions={documentActions(document)} kind="context" />
        </ContextMenuContent>
      </SidebarMenuItem>
    </ContextMenu>
  )

  return (
    <Sidebar>
      <SidebarHeader>
        <div className="flex items-center justify-between gap-2 px-2 pt-1">
          <span className="font-heading font-medium">Lectern</span>
          <div className="flex items-center gap-1">
            <Button
              size="icon-sm"
              variant="ghost"
              aria-label="New folder"
              title="New folder"
              onClick={() => startFolderRename(library.createFolder())}
            >
              <FolderPlusIcon />
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => library.create()}
            >
              <PlusIcon data-icon="inline-start" />
              New
            </Button>
          </div>
        </div>
        <SidebarInput
          placeholder="Search documents"
          aria-label="Search documents"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </SidebarHeader>
      <ContextMenu>
        <ContextMenuTrigger
          className="[&_input]:select-text"
          render={<SidebarContent />}
        >
          {matches.length === 0 && shownFolders.length === 0 && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No documents found</EmptyTitle>
                <EmptyDescription>
                  No title matches your search.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {(loose.length > 0 || dragging) && (
            <SidebarGroup
              className="rounded-lg data-[drop-target=true]:bg-sidebar-accent"
              {...dropZone(null)}
            >
              <SidebarGroupContent>
                {loose.length === 0 && (
                  <p className="px-2 py-1 text-xs text-muted-foreground">
                    Drop here to take out of its folder
                  </p>
                )}
                <SidebarMenu>{loose.map(renderDocument)}</SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          )}
          {shownFolders.map((folder) => {
            const inside = matches.filter(
              (document) => document.folder === folder
            )
            return (
              <Collapsible key={folder} defaultOpen>
                <SidebarGroup
                  className="rounded-lg data-[drop-target=true]:bg-sidebar-accent"
                  {...dropZone(folder)}
                >
                  {renamingFolder === folder ? (
                    <SidebarInput
                      autoFocus
                      aria-label="Folder name"
                      defaultValue={folder}
                      onFocus={(event) => event.target.select()}
                      onBlur={(event) =>
                        finishFolderRename(folder, event.target.value)
                      }
                      onKeyDown={(event) => {
                        if (event.key === "Enter")
                          finishFolderRename(folder, event.currentTarget.value)
                        if (event.key === "Escape")
                          finishFolderRename(folder, null)
                      }}
                    />
                  ) : (
                    <ContextMenu>
                      <ContextMenuTrigger render={<div />}>
                        <SidebarGroupLabel
                          className="gap-1.5 data-panel-open:[&>svg:first-child]:rotate-90"
                          render={<CollapsibleTrigger />}
                          onDoubleClick={() => startFolderRename(folder)}
                        >
                          <ChevronRightIcon className="transition-transform" />
                          <FolderIcon />
                          <span className="truncate">{folder}</span>
                        </SidebarGroupLabel>
                      </ContextMenuTrigger>
                      <ContextMenuContent finalFocus={keepFocusForRename}>
                        <ActionItems
                          actions={folderActions(folder)}
                          kind="context"
                        />
                      </ContextMenuContent>
                    </ContextMenu>
                  )}
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      render={
                        <SidebarGroupAction
                          aria-label={`Actions for folder ${folder}`}
                        />
                      }
                    >
                      <MoreHorizontalIcon />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                      align="start"
                      finalFocus={keepFocusForRename}
                    >
                      <ActionItems
                        actions={folderActions(folder)}
                        kind="dropdown"
                      />
                    </DropdownMenuContent>
                  </DropdownMenu>
                  <CollapsibleContent>
                    <SidebarGroupContent>
                      {inside.length === 0 && (
                        <p className="px-2 py-1 text-xs text-muted-foreground">
                          No documents
                        </p>
                      )}
                      <SidebarMenu>{inside.map(renderDocument)}</SidebarMenu>
                    </SidebarGroupContent>
                  </CollapsibleContent>
                </SidebarGroup>
              </Collapsible>
            )
          })}
        </ContextMenuTrigger>
        <ContextMenuContent finalFocus={keepFocusForRename}>
          <ActionItems actions={backgroundActions} kind="context" />
        </ContextMenuContent>
      </ContextMenu>
      <SidebarFooter>
        <input
          ref={filePicker}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={importFile}
        />
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => filePicker.current?.click()}
          >
            <UploadIcon data-icon="inline-start" />
            Import
          </Button>
          <Button
            size="sm"
            variant="outline"
            disabled={saved.length === 0}
            onClick={() =>
              downloadText("lectern-library.json", serializeLibrary(saved))
            }
          >
            <DownloadIcon data-icon="inline-start" />
            Export all
          </Button>
        </div>
        <Button size="sm" variant="ghost" onClick={() => setAboutOpen(true)}>
          <InfoIcon data-icon="inline-start" />
          About and privacy
        </Button>
      </SidebarFooter>
      {aboutOpen && <AboutDialog onClose={() => setAboutOpen(false)} />}
      <AlertDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete "{deleting?.title}"?</AlertDialogTitle>
            <AlertDialogDescription>
              The document is removed from this browser and cannot be recovered.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => {
                if (deleting) library.remove(deleting.id)
                setDeleting(null)
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sidebar>
  )
}
