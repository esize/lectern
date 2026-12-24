import type { LucideIcon } from "lucide-react"
import { Fragment } from "react"

import {
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuSub,
  ContextMenuSubContent,
  ContextMenuSubTrigger,
} from "@/components/ui/context-menu"
import {
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/ui/dropdown-menu"

export interface Action {
  label: string
  icon?: LucideIcon
  onSelect?: () => void
  /** Makes this a submenu. */
  children?: Action[]
  /** Starts a new group, drawn after a separator. */
  separated?: boolean
  destructive?: boolean
}

const KITS = {
  dropdown: {
    Group: DropdownMenuGroup,
    Item: DropdownMenuItem,
    Separator: DropdownMenuSeparator,
    Sub: DropdownMenuSub,
    SubTrigger: DropdownMenuSubTrigger,
    SubContent: DropdownMenuSubContent,
  },
  context: {
    Group: ContextMenuGroup,
    Item: ContextMenuItem,
    Separator: ContextMenuSeparator,
    Sub: ContextMenuSub,
    SubTrigger: ContextMenuSubTrigger,
    SubContent: ContextMenuSubContent,
  },
}

function grouped(actions: Action[]): Action[][] {
  const groups: Action[][] = []
  for (const action of actions) {
    if (action.separated || groups.length === 0) groups.push([])
    groups[groups.length - 1]?.push(action)
  }
  return groups
}

/** The same list of actions, drawn as the items of a dropdown menu or of a right-click menu. */
export function ActionItems({
  actions,
  kind,
}: {
  actions: Action[]
  kind: keyof typeof KITS
}) {
  const { Group, Item, Separator, Sub, SubTrigger, SubContent } = KITS[kind]
  return grouped(actions).map((group, index) => (
    <Fragment key={index}>
      {index > 0 && <Separator />}
      <Group>
        {group.map(({ label, icon: Icon, onSelect, children, destructive }) =>
          children ? (
            <Sub key={label}>
              <SubTrigger>
                {Icon && <Icon />}
                {label}
              </SubTrigger>
              <SubContent>
                <ActionItems actions={children} kind={kind} />
              </SubContent>
            </Sub>
          ) : (
            <Item
              key={label}
              variant={destructive ? "destructive" : "default"}
              onClick={onSelect}
            >
              {Icon && <Icon />}
              {label}
            </Item>
          )
        )}
      </Group>
    </Fragment>
  ))
}
