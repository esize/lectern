import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"

interface ChoiceProps<T extends string> {
  value: T
  onChange: (value: T) => void
  options: { value: T; label: string }[]
  "aria-label": string
}

export function Choice<T extends string>({ value, onChange, options, ...props }: ChoiceProps<T>) {
  return (
    <ToggleGroup
      variant="outline"
      value={[value]}
      onValueChange={(next) => {
        const picked = options.find((option) => option.value === next[0])
        if (picked) onChange(picked.value)
      }}
      {...props}
    >
      {options.map((option) => (
        <ToggleGroupItem key={option.value} value={option.value}>
          {option.label}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  )
}
