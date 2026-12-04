import { AlertTriangleIcon, MoreHorizontalIcon, PencilIcon, Trash2Icon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { buttonVariants } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import type { Task } from '@/lib/api/types'
import { formatDate, formatDateTime, formatRelative } from '@/lib/format'
import { cn } from '@/lib/utils'
import { PriorityLabel, StatusBadge } from './TaskBadges'

export function TaskTable({
  tasks,
  caption,
  showOwner,
  selected,
  onSelect,
  onSelectAll,
  onEdit,
  onDelete,
}: {
  tasks: Task[]
  caption: string
  showOwner: boolean
  selected: ReadonlySet<string>
  onSelect: (id: string, checked: boolean) => void
  onSelectAll: (checked: boolean) => void
  onEdit: (task: Task) => void
  onDelete: (task: Task) => void
}) {
  const selectedCount = tasks.filter((t) => selected.has(t.id)).length
  const allSelected = tasks.length > 0 && selectedCount === tasks.length

  return (
    <Table
      containerProps={{
        role: 'region',
        'aria-labelledby': 'tasks-caption',
        tabIndex: 0, // lets keyboard users scroll it horizontally
        className: 'rounded-lg border focus-visible:ring-2 focus-visible:ring-ring outline-none',
      }}
    >
      <TableCaption id="tasks-caption" className="sr-only">
        {caption}
      </TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead className="w-10">
            <Checkbox
              aria-label="Select all tasks on this page"
              checked={allSelected}
              indeterminate={selectedCount > 0 && !allSelected}
              onCheckedChange={(checked) => onSelectAll(checked)}
            />
          </TableHead>
          <TableHead className="min-w-64">Title</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Due</TableHead>
          {showOwner && <TableHead>Owner</TableHead>}
          <TableHead>Updated</TableHead>
          <TableHead className="w-10">
            <span className="sr-only">Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tasks.map((task) => (
          <TableRow
            key={task.id}
            data-state={selected.has(task.id) ? 'selected' : undefined}
            className={cn(task.isOverdue && 'bg-destructive/5 hover:bg-destructive/10')}
          >
            <TableCell>
              <Checkbox
                aria-label={`Select "${task.title}"`}
                checked={selected.has(task.id)}
                onCheckedChange={(checked) => onSelect(task.id, checked)}
              />
            </TableCell>
            <th scope="row" className="p-2 text-left align-middle font-normal">
              <div className="font-medium">{task.title}</div>
              {task.tags.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1">
                  {task.tags.map((tag) => (
                    <span key={tag} className="text-xs text-muted-foreground">
                      #{tag}
                    </span>
                  ))}
                </div>
              )}
            </th>
            <TableCell>
              <StatusBadge status={task.status} />
            </TableCell>
            <TableCell>
              <PriorityLabel priority={task.priority} />
            </TableCell>
            <TableCell className="whitespace-nowrap">
              {task.dueDate ? (
                <span
                  className={cn(
                    'inline-flex items-center gap-1.5',
                    task.isOverdue && 'font-medium text-destructive',
                  )}
                >
                  {task.isOverdue && <AlertTriangleIcon className="size-3.5" aria-hidden />}
                  {formatDate(task.dueDate)}
                  {task.isOverdue && (
                    <Badge variant="destructive" className="ml-1">
                      Overdue
                    </Badge>
                  )}
                </span>
              ) : (
                <span className="text-muted-foreground">
                  <span aria-hidden>—</span>
                  <span className="sr-only">No due date</span>
                </span>
              )}
            </TableCell>
            {showOwner && (
              <TableCell className="text-muted-foreground">{task.owner.email ?? 'Unknown'}</TableCell>
            )}
            <TableCell className="whitespace-nowrap text-muted-foreground">
              <time dateTime={task.updatedAt} title={formatDateTime(task.updatedAt)}>
                {formatRelative(task.updatedAt)}
              </time>
            </TableCell>
            <TableCell>
              <DropdownMenu>
                <DropdownMenuTrigger
                  aria-label={`Actions for "${task.title}"`}
                  className={buttonVariants({ variant: 'ghost', size: 'icon-sm' })}
                >
                  <MoreHorizontalIcon aria-hidden />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => onEdit(task)}>
                    <PencilIcon aria-hidden />
                    Edit
                  </DropdownMenuItem>
                  <DropdownMenuItem variant="destructive" onClick={() => onDelete(task)}>
                    <Trash2Icon aria-hidden />
                    Delete
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

export function TaskTableSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <div className="rounded-lg border" role="status" aria-label="Loading tasks">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b p-3 last:border-0">
          <div className="h-4 w-1/3 animate-pulse rounded bg-muted" />
          <div className="h-4 w-20 animate-pulse rounded bg-muted" />
          <div className="h-4 w-16 animate-pulse rounded bg-muted" />
          <div className="ml-auto h-4 w-24 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  )
}
