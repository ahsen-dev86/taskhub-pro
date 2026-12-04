import { XIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MultiSelectFilter } from './MultiSelectFilter'
import { SearchInput } from './SearchInput'
import { TagFilter } from './TagFilter'
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from './task-labels'
import type { useTaskSearchParams } from './useTaskSearchParams'

const toggle = <T,>(list: T[], value: T, checked: boolean) =>
  checked ? [...new Set([...list, value])] : list.filter((v) => v !== value)

type Props = Pick<
  ReturnType<typeof useTaskSearchParams>,
  'filters' | 'update' | 'clearFilters' | 'hasActiveFilters'
>

export function TaskFiltersBar({ filters, update, clearFilters, hasActiveFilters }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <SearchInput value={filters.q} onCommit={(q) => update({ q }, { replace: true })} />
      <MultiSelectFilter
        label="Status"
        options={STATUSES}
        labels={STATUS_LABEL}
        selected={filters.status}
        onToggle={(value, checked) => update((f) => ({ status: toggle(f.status, value, checked) }))}
      />
      <MultiSelectFilter
        label="Priority"
        options={PRIORITIES}
        labels={PRIORITY_LABEL}
        selected={filters.priority}
        onToggle={(value, checked) =>
          update((f) => ({ priority: toggle(f.priority, value, checked) }))
        }
      />
      <TagFilter
        tags={filters.tags}
        onAdd={(added) => update((f) => ({ tags: [...new Set([...f.tags, ...added])] }))}
        onRemove={(tag) => update((f) => ({ tags: f.tags.filter((t) => t !== tag) }))}
      />
      {hasActiveFilters && (
        <Button variant="ghost" onClick={clearFilters}>
          <XIcon aria-hidden />
          Clear filters
        </Button>
      )}
    </div>
  )
}
