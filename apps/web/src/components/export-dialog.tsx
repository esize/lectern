import { formatExport, type ExportOptions, type JsonDialect } from "@lectern/converter"
import { CopyIcon } from "lucide-react"
import { useState } from "react"
import { toast } from "sonner"

import { Choice } from "@/components/choice"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldContent, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"

interface ExportDialogProps {
  source: string
  /** The selected lines, when the editor has a selection. */
  selection: string | null
  onClose: () => void
}

type Format = ExportOptions["format"]

function format(text: string, options: ExportOptions) {
  try {
    return formatExport(text, options)
  } catch (error) {
    return error instanceof Error ? error.message : "Export failed."
  }
}

export function ExportDialog({ source, selection, onClose }: ExportDialogProps) {
  const [kind, setKind] = useState<Format>("minimessage")
  const [dialect, setDialect] = useState<JsonDialect>("modern")
  const [jsonShape, setJsonShape] = useState<"lines" | "array">("lines")
  const [yamlShape, setYamlShape] = useState<"strings" | "list">("strings")
  const [selectionOnly, setSelectionOnly] = useState(selection !== null)

  const options: ExportOptions =
    kind === "json"
      ? { format: kind, dialect, shape: jsonShape }
      : kind === "yaml"
        ? { format: kind, shape: yamlShape }
        : { format: kind }
  const output = format(selectionOnly && selection !== null ? selection : source, options)

  async function copy() {
    try {
      await navigator.clipboard.writeText(output)
      toast("Copied to clipboard")
      onClose()
    } catch {
      toast.error("The browser blocked copying. Select the text and copy it by hand.")
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Export</DialogTitle>
          <DialogDescription>Copy this document in the format your plugin or config expects.</DialogDescription>
        </DialogHeader>
        <FieldGroup>
          <Field>
            <FieldLabel>Format</FieldLabel>
            <Choice
              aria-label="Format"
              value={kind}
              onChange={setKind}
              options={[
                { value: "minimessage", label: "MiniMessage" },
                { value: "json", label: "JSON" },
                { value: "yaml", label: "YAML" },
              ]}
            />
          </Field>
          {kind === "json" && (
            <>
              <Field>
                <FieldLabel>Minecraft version</FieldLabel>
                <Choice
                  aria-label="Minecraft version"
                  value={dialect}
                  onChange={setDialect}
                  options={[
                    { value: "modern", label: "1.21.5 and later" },
                    { value: "legacy", label: "Before 1.21.5" },
                  ]}
                />
              </Field>
              <Field>
                <FieldLabel>Layout</FieldLabel>
                <Choice
                  aria-label="Layout"
                  value={jsonShape}
                  onChange={setJsonShape}
                  options={[
                    { value: "lines", label: "One component per line" },
                    { value: "array", label: "Array" },
                  ]}
                />
              </Field>
            </>
          )}
          {kind === "yaml" && (
            <Field>
              <FieldLabel>Layout</FieldLabel>
              <Choice
                aria-label="Layout"
                value={yamlShape}
                onChange={setYamlShape}
                options={[
                  { value: "strings", label: "Quoted strings" },
                  { value: "list", label: "List" },
                ]}
              />
            </Field>
          )}
          {selection !== null && (
            <Field orientation="horizontal">
              <Switch id="export-selection" checked={selectionOnly} onCheckedChange={setSelectionOnly} />
              <FieldContent>
                <FieldLabel htmlFor="export-selection">Selected lines only</FieldLabel>
              </FieldContent>
            </Field>
          )}
          <Field>
            <FieldLabel htmlFor="export-output">Output</FieldLabel>
            <Textarea id="export-output" className="max-h-64 font-mono" rows={8} readOnly value={output} />
          </Field>
        </FieldGroup>
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Close</DialogClose>
          <Button onClick={copy}>
            <CopyIcon data-icon="inline-start" />
            Copy
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
