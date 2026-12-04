import { ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, CircleCheckIcon, CircleDashedIcon, CircleDotIcon } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import type { TaskPriority, TaskStatus } from '@/lib/api/types'
import { cn } from '@/lib/utils'
import { PRIORITY_LABEL, STATUS_LABEL } from './task-labels'

const STATUS_STYLE: Record<TaskStatus, { icon: typeof CircleDotIcon; className: string }> = {
  todo: { icon: CircleDashedIcon, className: 'text-muted-foreground' },
  in_progress: {
    icon: CircleDotIcon,
    className: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  done: {
    icon: CircleCheckIcon,
    className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
}

export function StatusBadge({ status }: { status: TaskStatus }) {
  const { icon: Icon, className } = STATUS_STYLE[status]
  return (
    <Badge variant="outline" className={cn('gap-1', className)}>
      <Icon aria-hidden />
      {STATUS_LABEL[status]}
    </Badge>
  )
}

const PRIORITY_STYLE: Record<TaskPriority, { icon: typeof ArrowUpIcon; className: string }> = {
  high: { icon: ArrowUpIcon, className: 'text-orange-600 dark:text-orange-400' },
  medium: { icon: ArrowRightIcon, className: 'text-foreground' },
  low: { icon: ArrowDownIcon, className: 'text-muted-foreground' },
}

export function PriorityLabel({ priority }: { priority: TaskPriority }) {
  const { icon: Icon, className } = PRIORITY_STYLE[priority]
  return (
    <span className={cn('inline-flex items-center gap-1 text-sm', className)}>
      <Icon className="size-3.5" aria-hidden />
      {PRIORITY_LABEL[priority]}
    </span>
  )
}
