import { ChevronDownIcon, Loader2Icon, XIcon } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from './task-labels'
import { useBulkUpdate, type BulkSet } from './useTaskMutations'

/** Shown while rows are selected: set status or priority on all of them at once. */
export function BulkActionsBar({ ids, onDone }: { ids: string[]; onDone: () => void }) {
  const bulk = useBulkUpdate()
  const apply = (set: BulkSet) => bulk.mutate({ ids, set }, { onSuccess: onDone })

  return (
    <div
      role="region"
      aria-label="Bulk actions"
      className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/50 px-3 py-2"
    >
      <span className="text-sm font-medium" aria-live="polite">
        {ids.length} selected
      </span>
      {bulk.isPending && (
        <Loader2Icon className="size-4 animate-spin text-muted-foreground" aria-label="Updating" />
      )}

      <div className="ml-auto flex flex-wrap gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={bulk.isPending}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Set status
            <ChevronDownIcon aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {STATUSES.map((status) => (
              <DropdownMenuItem key={status} onClick={() => apply({ status })}>
                {STATUS_LABEL[status]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={bulk.isPending}
            className={buttonVariants({ variant: 'outline', size: 'sm' })}
          >
            Set priority
            <ChevronDownIcon aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            {PRIORITIES.map((priority) => (
              <DropdownMenuItem key={priority} onClick={() => apply({ priority })}>
                {PRIORITY_LABEL[priority]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        <Button variant="ghost" size="sm" onClick={onDone} disabled={bulk.isPending}>
          <XIcon aria-hidden />
          Clear selection
        </Button>
      </div>
    </div>
  )
}
