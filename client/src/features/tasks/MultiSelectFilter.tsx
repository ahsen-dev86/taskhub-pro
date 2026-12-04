import { ChevronDownIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'

/** A button that opens a checklist; selected values are shown as a count. */
export function MultiSelectFilter<T extends string>({
  label,
  options,
  labels,
  selected,
  onToggle,
}: {
  label: string
  options: T[]
  labels: Record<T, string>
  selected: T[]
  /** Reports one change; the parent applies it to the latest URL state. */
  onToggle: (value: T, checked: boolean) => void
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={buttonVariants({ variant: 'outline' })}
        aria-label={
          selected.length ? `${label}: ${selected.map((v) => labels[v]).join(', ')}` : label
        }
      >
        {label}
        {selected.length > 0 && (
          <Badge variant="secondary" className="rounded-sm px-1 font-normal">
            {selected.length}
          </Badge>
        )}
        <ChevronDownIcon className="text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-44">
        {options.map((option) => (
          <DropdownMenuCheckboxItem
            key={option}
            checked={selected.includes(option)}
            onCheckedChange={(checked) => onToggle(option, checked)}
          >
            {labels[option]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
