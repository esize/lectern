import { NAMED_COLORS, tagPair } from "@lectern/converter"
import {
  BlendIcon,
  BoldIcon,
  EyeOffIcon,
  ItalicIcon,
  MessageSquareTextIcon,
  MousePointerClickIcon,
  PaletteIcon,
  PlusIcon,
  RainbowIcon,
  StrikethroughIcon,
  UnderlineIcon,
  XIcon,
  type LucideIcon,
} from "lucide-react"
import { useState, type ReactNode } from "react"

import { Choice } from "@/components/choice"
import { Preview } from "@/components/preview"
import { Button } from "@/components/ui/button"
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverHeader, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"

type Wrap = (open: string, close: string) => void

const DECORATIONS: { tag: string; label: string; icon: LucideIcon }[] = [
  { tag: "bold", label: "Bold", icon: BoldIcon },
  { tag: "italic", label: "Italic", icon: ItalicIcon },
  { tag: "underlined", label: "Underlined", icon: UnderlineIcon },
  { tag: "strikethrough", label: "Strikethrough", icon: StrikethroughIcon },
  { tag: "obfuscated", label: "Obfuscated", icon: EyeOffIcon },
]

const CLICK_ACTIONS = [
  { value: "run_command", label: "Run command" },
  { value: "suggest_command", label: "Suggest command" },
  { value: "open_url", label: "Open URL" },
  { value: "copy_to_clipboard", label: "Copy" },
] as const

const HEX = /^#[0-9a-f]{6}$/i

interface ToolProps {
  label: string
  icon: LucideIcon
  children: (close: () => void) => ReactNode
}

function Tool({ label, icon: Icon, children }: ToolProps) {
  const [open, setOpen] = useState(false)
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button size="icon-sm" variant="ghost" aria-label={label} title={label} />}>
        <Icon />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80">
        <PopoverHeader>
          <PopoverTitle>{label}</PopoverTitle>
        </PopoverHeader>
        {open && children(() => setOpen(false))}
      </PopoverContent>
    </Popover>
  )
}

function ColorForm({ onPick }: { onPick: (color: string) => void }) {
  const [hex, setHex] = useState("#")
  return (
    <FieldGroup>
      <div className="grid grid-cols-8 gap-1.5">
        {NAMED_COLORS.map((color) => (
          <button
            key={color.name}
            type="button"
            className="size-7 rounded-md border outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            style={{ backgroundColor: color.hex }}
            aria-label={color.name.replaceAll("_", " ")}
            title={color.name}
            onClick={() => onPick(color.name)}
          />
        ))}
      </div>
      <Field data-invalid={hex.length > 1 && !HEX.test(hex)}>
        <FieldLabel htmlFor="tool-hex">Hex colour</FieldLabel>
        <div className="flex gap-2">
          <Input
            id="tool-hex"
            className="font-mono"
            placeholder="#RRGGBB"
            aria-invalid={hex.length > 1 && !HEX.test(hex)}
            value={hex}
            onChange={(event) => setHex(event.target.value)}
          />
          <Button disabled={!HEX.test(hex)} onClick={() => onPick(hex.toLowerCase())}>
            Apply
          </Button>
        </div>
      </Field>
    </FieldGroup>
  )
}

function GradientForm({ onApply }: { onApply: (stops: string[]) => void }) {
  const [stops, setStops] = useState(["#ff5555", "#ffaa00"])
  const [open] = tagPair("gradient", ...stops)
  return (
    <FieldGroup>
      <Field>
        <FieldLabel>Colour stops</FieldLabel>
        <div className="flex flex-wrap items-center gap-2">
          {stops.map((stop, index) => (
            <div key={index} className="flex items-center">
              <input
                type="color"
                className="size-8 rounded-md border bg-transparent"
                aria-label={`Stop ${index + 1}`}
                value={stop}
                onChange={(event) => setStops(stops.map((other, at) => (at === index ? event.target.value : other)))}
              />
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label={`Remove stop ${index + 1}`}
                disabled={stops.length <= 2}
                onClick={() => setStops(stops.filter((_, at) => at !== index))}
              >
                <XIcon />
              </Button>
            </div>
          ))}
          <Button size="icon-sm" variant="outline" aria-label="Add stop" onClick={() => setStops([...stops, "#55ffff"])}>
            <PlusIcon />
          </Button>
        </div>
      </Field>
      <Preview source={`${open}The quick brown fox jumps`} />
      <Button onClick={() => onApply(stops)}>Apply</Button>
    </FieldGroup>
  )
}

function ClickForm({ onApply }: { onApply: (action: string, value: string) => void }) {
  const [action, setAction] = useState<(typeof CLICK_ACTIONS)[number]["value"]>("run_command")
  const [value, setValue] = useState("")
  return (
    <FieldGroup>
      <Field>
        <FieldLabel>Action</FieldLabel>
        <Choice aria-label="Action" value={action} onChange={setAction} options={[...CLICK_ACTIONS]} />
      </Field>
      <Field>
        <FieldLabel htmlFor="tool-click-value">{action === "open_url" ? "URL" : action === "copy_to_clipboard" ? "Text" : "Command"}</FieldLabel>
        <Input id="tool-click-value" value={value} onChange={(event) => setValue(event.target.value)} />
      </Field>
      <Button disabled={!value} onClick={() => onApply(action, value)}>
        Apply
      </Button>
    </FieldGroup>
  )
}

function HoverForm({ onApply }: { onApply: (text: string) => void }) {
  const [text, setText] = useState("")
  return (
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="tool-hover-text">Hover text</FieldLabel>
        <Input id="tool-hover-text" value={text} onChange={(event) => setText(event.target.value)} />
        <FieldDescription>MiniMessage tags are allowed here.</FieldDescription>
      </Field>
      {text && <Preview source={text} />}
      <Button disabled={!text} onClick={() => onApply(text)}>
        Apply
      </Button>
    </FieldGroup>
  )
}

export function Toolbar({ onWrap }: { onWrap: Wrap }) {
  const wrap = (name: string, ...args: string[]) => onWrap(...tagPair(name, ...args))

  return (
    <div className="flex items-center gap-0.5" role="toolbar" aria-label="Formatting">
      {DECORATIONS.map(({ tag, label, icon: Icon }) => (
        <Button key={tag} size="icon-sm" variant="ghost" aria-label={label} title={label} onClick={() => wrap(tag)}>
          <Icon />
        </Button>
      ))}
      <Separator orientation="vertical" className="mx-1 h-5" />
      <Tool label="Colour" icon={PaletteIcon}>
        {(close) => (
          <ColorForm
            onPick={(color) => {
              wrap(color)
              close()
            }}
          />
        )}
      </Tool>
      <Tool label="Gradient" icon={BlendIcon}>
        {(close) => (
          <GradientForm
            onApply={(stops) => {
              wrap("gradient", ...stops)
              close()
            }}
          />
        )}
      </Tool>
      <Button size="icon-sm" variant="ghost" aria-label="Rainbow" title="Rainbow" onClick={() => wrap("rainbow")}>
        <RainbowIcon />
      </Button>
      <Separator orientation="vertical" className="mx-1 h-5" />
      <Tool label="Click action" icon={MousePointerClickIcon}>
        {(close) => (
          <ClickForm
            onApply={(action, value) => {
              wrap("click", action, value)
              close()
            }}
          />
        )}
      </Tool>
      <Tool label="Hover text" icon={MessageSquareTextIcon}>
        {(close) => (
          <HoverForm
            onApply={(text) => {
              wrap("hover", "show_text", text)
              close()
            }}
          />
        )}
      </Tool>
    </div>
  )
}
