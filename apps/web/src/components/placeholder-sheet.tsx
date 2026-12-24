import type { Placeholder } from "@lectern/converter"
import { PlusIcon, XIcon } from "lucide-react"

import { Choice } from "@/components/choice"
import { Button } from "@/components/ui/button"
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty"
import { Field, FieldGroup, FieldLabel, FieldLegend, FieldSet } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Switch } from "@/components/ui/switch"

interface PlaceholderSheetProps {
  placeholders: Placeholder[]
  onChange: (placeholders: Placeholder[]) => void
  onClose: () => void
}

type Kind = NonNullable<Placeholder["kind"]>

const KINDS: { value: Kind; label: string }[] = [
  { value: "tag", label: "<name>" },
  { value: "percent", label: "%name%" },
]

const written = ({ name, kind }: Placeholder) => (kind === "percent" ? `%${name}%` : `<${name}>`)

/** Keeps only characters valid for the style. Typing the delimiters themselves switches style. */
function readName(text: string, current: Kind): Pick<Placeholder, "name" | "kind"> {
  const kind = text.startsWith("%") ? "percent" : text.startsWith("<") ? "tag" : current
  const name = kind === "percent" ? text.replace(/[^A-Za-z0-9_.:-]/g, "") : text.toLowerCase().replace(/[^a-z0-9_-]/g, "")
  return { name, kind }
}

export function PlaceholderSheet({ placeholders, onChange, onClose }: PlaceholderSheetProps) {
  const edit = (index: number, change: Partial<Placeholder>) =>
    onChange(placeholders.map((placeholder, other) => (other === index ? { ...placeholder, ...change } : placeholder)))

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>Placeholders</SheetTitle>
          <SheetDescription>
            Sample values for custom tags such as &lt;player&gt; and PlaceholderAPI tokens such as %player_name%, used
            only in this document's preview.
          </SheetDescription>
        </SheetHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-auto px-4 pb-4">
          {placeholders.length === 0 && (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>No placeholders</EmptyTitle>
                <EmptyDescription>Tags without a value are shown literally, as the server would.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          )}
          {placeholders.map((placeholder, index) => (
            <FieldSet key={index}>
              <FieldLegend variant="label" className="flex w-full items-center justify-between">
                {placeholder.name ? written(placeholder) : "New placeholder"}
                <Button
                  size="icon-xs"
                  variant="ghost"
                  aria-label="Remove placeholder"
                  onClick={() => onChange(placeholders.filter((_, other) => other !== index))}
                >
                  <XIcon />
                </Button>
              </FieldLegend>
              <FieldGroup>
                <Field>
                  <FieldLabel>Written as</FieldLabel>
                  <Choice
                    aria-label="Written as"
                    value={placeholder.kind ?? "tag"}
                    onChange={(kind) => edit(index, readName(placeholder.name, kind))}
                    options={KINDS}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`placeholder-name-${index}`}>Name</FieldLabel>
                  <Input
                    id={`placeholder-name-${index}`}
                    placeholder={placeholder.kind === "percent" ? "player_name" : "player"}
                    value={placeholder.name}
                    onChange={(event) => edit(index, readName(event.target.value, placeholder.kind ?? "tag"))}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor={`placeholder-value-${index}`}>Sample value</FieldLabel>
                  <Input
                    id={`placeholder-value-${index}`}
                    value={placeholder.value}
                    onChange={(event) => edit(index, { value: event.target.value })}
                  />
                </Field>
                <Field orientation="horizontal">
                  <Switch
                    id={`placeholder-parsed-${index}`}
                    checked={placeholder.parsed}
                    onCheckedChange={(parsed) => edit(index, { parsed })}
                  />
                  <FieldLabel htmlFor={`placeholder-parsed-${index}`}>Parse value as MiniMessage</FieldLabel>
                </Field>
              </FieldGroup>
            </FieldSet>
          ))}
          <Button variant="outline" onClick={() => onChange([...placeholders, { name: "", value: "", parsed: false, kind: "tag" }])}>
            <PlusIcon data-icon="inline-start" />
            Add placeholder
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  )
}
