import { autocompletion, type CompletionContext, type CompletionResult } from "@codemirror/autocomplete"
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands"
import { linter, type Diagnostic } from "@codemirror/lint"
import { EditorSelection, EditorState, RangeSetBuilder } from "@codemirror/state"
import {
  Decoration,
  EditorView,
  ViewPlugin,
  keymap,
  lineNumbers,
  type DecorationSet,
  type ViewUpdate,
} from "@codemirror/view"
import { TAG_NAMES, diagnose, tokenize, type TokenKind } from "@lectern/converter"
import { useEffect, useImperativeHandle, useRef, type Ref } from "react"

export interface Paste {
  from: number
  to: number
  text: string
}

export interface EditorHandle {
  /** Replaces a pasted range, unless the text there has changed since. */
  replacePaste(paste: Paste, replacement: string): boolean
  /** The full lines covered by a non-empty selection. */
  selectedLines(): string | null
  /** Puts a tag pair around each selection, keeping the text selected. */
  wrapSelection(open: string, close: string): void
}

interface EditorProps {
  value: string
  onChange: (value: string) => void
  onPaste: (paste: Paste) => void
  /** Custom tag names that the preview resolves, so they are not reported as unknown. */
  customTags: ReadonlySet<string>
  ref?: Ref<EditorHandle>
}

const MARKS: Record<TokenKind, Decoration> = {
  punctuation: Decoration.mark({ class: "cm-mm-punctuation" }),
  "tag-name": Decoration.mark({ class: "cm-mm-tag-name" }),
  "tag-arg": Decoration.mark({ class: "cm-mm-tag-arg" }),
  placeholder: Decoration.mark({ class: "cm-mm-placeholder" }),
}

function buildDecorations(view: EditorView): DecorationSet {
  const builder = new RangeSetBuilder<Decoration>()
  const { doc } = view.state
  for (let number = 1; number <= doc.lines; number++) {
    const line = doc.line(number)
    for (const token of tokenize(line.text)) {
      builder.add(line.from + token.from, line.from + token.to, MARKS[token.kind])
    }
  }
  return builder.finish()
}

const highlighter = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet

    constructor(view: EditorView) {
      this.decorations = buildDecorations(view)
    }

    update(update: ViewUpdate) {
      if (update.docChanged) this.decorations = buildDecorations(update.view)
    }
  },
  { decorations: (plugin) => plugin.decorations }
)

const theme = EditorView.theme({
  "&": { height: "100%", fontSize: "14px", backgroundColor: "transparent" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", lineHeight: "1.6" },
  ".cm-content": { caretColor: "var(--foreground)" },
  ".cm-cursor": { borderLeftColor: "var(--foreground)" },
  ".cm-gutters": { backgroundColor: "transparent", color: "var(--muted-foreground)", border: "none" },
  ".cm-mm-punctuation": { color: "var(--muted-foreground)" },
  ".cm-mm-tag-name": { color: "var(--syntax-tag)" },
  ".cm-mm-tag-arg": { color: "var(--syntax-arg)" },
  ".cm-mm-placeholder": {
    color: "var(--syntax-placeholder)",
    backgroundColor: "var(--muted)",
    borderRadius: "3px",
  },
})

function completeTag(context: CompletionContext): CompletionResult | null {
  const typed = context.matchBefore(/<[/!]?[a-z_]*/)
  if (!typed) return null
  const prefix = /^<[/!]?/.exec(typed.text)?.[0].length ?? 1
  return {
    from: typed.from + prefix,
    options: TAG_NAMES.map((label) => ({ label, type: "keyword" })),
    validFor: /^[a-z_]*$/,
  }
}

function lint(view: EditorView, customTags: ReadonlySet<string>): Diagnostic[] {
  const found: Diagnostic[] = []
  const { doc } = view.state
  for (let number = 1; number <= doc.lines; number++) {
    const line = doc.line(number)
    for (const problem of diagnose(line.text, customTags)) {
      found.push({ ...problem, from: line.from + problem.from, to: line.from + problem.to })
    }
  }
  return found
}

function pastes(update: ViewUpdate): Paste[] {
  const found: Paste[] = []
  for (const transaction of update.transactions) {
    if (!transaction.isUserEvent("input.paste")) continue
    transaction.changes.iterChanges((_fromA, _toA, from, to, inserted) => {
      found.push({ from, to, text: inserted.toString() })
    })
  }
  return found
}

export function Editor({ value, onChange, onPaste, customTags, ref }: EditorProps) {
  const host = useRef<HTMLDivElement>(null)
  const view = useRef<EditorView | null>(null)
  const handlers = useRef({ onChange, onPaste, customTags })

  useEffect(() => {
    handlers.current = { onChange, onPaste, customTags }
  })

  useEffect(() => {
    if (!host.current) return
    const created = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          history(),
          keymap.of([...defaultKeymap, ...historyKeymap]),
          EditorView.lineWrapping,
          highlighter,
          autocompletion({ override: [completeTag] }),
          linter((current) => lint(current, handlers.current.customTags)),
          theme,
          EditorView.updateListener.of((update) => {
            if (update.docChanged) handlers.current.onChange(update.state.doc.toString())
            // The handler may edit the document, which is not allowed until this update has finished.
            pastes(update).forEach((paste) => queueMicrotask(() => handlers.current.onPaste(paste)))
          }),
        ],
      }),
    })
    view.current = created
    return () => created.destroy()
    // The view owns the document after creation; later value changes are synced below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const current = view.current
    if (!current || current.state.doc.toString() === value) return
    current.dispatch({ changes: { from: 0, to: current.state.doc.length, insert: value } })
  }, [value])

  useImperativeHandle(ref, () => ({
    replacePaste(paste, replacement) {
      const current = view.current
      if (!current || current.state.sliceDoc(paste.from, paste.to) !== paste.text) return false
      current.dispatch({ changes: { from: paste.from, to: paste.to, insert: replacement } })
      return true
    },
    selectedLines() {
      const state = view.current?.state
      if (!state || state.selection.main.empty) return null
      const { from, to } = state.selection.main
      return state.sliceDoc(state.doc.lineAt(from).from, state.doc.lineAt(to).to)
    },
    wrapSelection(open, close) {
      const current = view.current
      if (!current) return
      current.dispatch(
        current.state.changeByRange((range) => ({
          changes: [
            { from: range.from, insert: open },
            { from: range.to, insert: close },
          ],
          range: EditorSelection.range(range.from + open.length, range.to + open.length),
        }))
      )
      current.focus()
    },
  }))

  return <div ref={host} className="h-full overflow-auto" aria-label="MiniMessage editor" />
}
