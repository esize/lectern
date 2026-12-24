import {
  PLACEHOLDER,
  applyPercentPlaceholders,
  miniMessageWith,
  placeholderResolver,
  type Placeholder,
} from "@lectern/converter"
import { TriangleAlertIcon } from "lucide-react"
import { useEffect, useRef, useState, type MouseEvent } from "react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import type { PreviewContext } from "@/lib/documents"
import { remoteSprites } from "@/lib/sprites"

const miniMessage = miniMessageWith(remoteSprites)

const MOTD_LINES = 2
const NO_PLACEHOLDERS: Placeholder[] = []

interface Hover {
  x: number
  y: number
  tooltip: string
}

function markPlaceholders(root: HTMLElement) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const nodes: Text[] = []
  while (walker.nextNode()) nodes.push(walker.currentNode as Text)

  for (const node of nodes) {
    const text = node.data
    const matches = [...text.matchAll(PLACEHOLDER)]
    if (matches.length === 0 || node.parentElement?.closest("[data-mm-obfuscated]")) continue
    const parts: (string | HTMLElement)[] = []
    let cursor = 0
    for (const match of matches) {
      const chip = document.createElement("span")
      chip.className = "mc-placeholder"
      chip.textContent = match[0]
      parts.push(text.slice(cursor, match.index), chip)
      cursor = match.index + match[0].length
    }
    node.replaceWith(...parts, text.slice(cursor))
  }
}

function renderLines(root: HTMLElement, lines: string[], placeholders: Placeholder[]) {
  const resolver = placeholderResolver(placeholders)
  root.replaceChildren()
  for (const line of lines) {
    const row = document.createElement("div")
    row.className = "mc-line"
    root.append(row)
    try {
      miniMessage.toHTML(miniMessage.deserialize(applyPercentPlaceholders(line, placeholders), resolver), row)
    } catch {
      row.textContent = line
    }
    markPlaceholders(row)
  }
}

function readHover(event: MouseEvent): Hover | null {
  const tooltip = (event.target as Element).closest("[data-mc-tooltip]")?.getAttribute("data-mc-tooltip")
  return tooltip ? { x: event.clientX, y: event.clientY, tooltip } : null
}

function announceClick(event: MouseEvent) {
  const clickable = (event.target as Element).closest("[data-mc-click-action]")
  if (!clickable) return
  toast(clickable.getAttribute("data-mc-click-action"), {
    description: clickable.getAttribute("data-mc-click-value"),
  })
}

interface PreviewProps {
  source: string
  context?: PreviewContext
  placeholders?: Placeholder[]
}

export function Preview({ source, context = "chat", placeholders = NO_PLACEHOLDERS }: PreviewProps) {
  const lines = useRef<HTMLDivElement>(null)
  const [hover, setHover] = useState<Hover | null>(null)
  const hidden = context === "motd" ? Math.max(0, source.split("\n").length - MOTD_LINES) : 0

  useEffect(() => {
    if (!lines.current) return
    const all = source.split("\n")
    renderLines(lines.current, context === "motd" ? all.slice(0, MOTD_LINES) : all, placeholders)
  }, [source, context, placeholders])

  return (
    <div className="flex h-full flex-col gap-2">
      {hidden > 0 && (
        <Alert>
          <TriangleAlertIcon />
          <AlertTitle>A server list entry shows two lines</AlertTitle>
          <AlertDescription>
            {hidden === 1 ? "The last line is" : `The last ${hidden} lines are`} not shown in this preview.
          </AlertDescription>
        </Alert>
      )}
      <div
        className="mc-stage min-h-0 flex-1 overflow-auto"
        onMouseMove={(event) => setHover(readHover(event))}
      onMouseLeave={() => setHover(null)}
      onClick={announceClick}
    >
      <div ref={lines} className={`mc-${context}`} />
      {hover && (
        // The markup is produced and escaped by the MiniMessage renderer, never taken from the page.
        <div
          className="mc-tooltip pointer-events-none fixed"
          style={{ left: hover.x + 14, top: hover.y + 14 }}
          dangerouslySetInnerHTML={{ __html: hover.tooltip }}
        />
      )}
      </div>
    </div>
  )
}
