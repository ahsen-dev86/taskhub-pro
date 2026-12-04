import { zodResolver } from '@hookform/resolvers/zod'
import { Loader2Icon } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { TaskInput } from '@/lib/api/tasks'
import type { Task, TaskPriority, TaskStatus } from '@/lib/api/types'
import { PRIORITIES, PRIORITY_LABEL, STATUSES, STATUS_LABEL } from './task-labels'
import { useCreateTask, useUpdateTask, writeErrorMessage } from './useTaskMutations'

/** "a, B ,a" → ["a", "b"]: same normalisation the API applies. */
const parseTags = (value: string) => [
  ...new Set(
    value
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean),
  ),
]

// The same limits as the API's CreateTaskDto, so most mistakes are caught
// before a request is sent. The server still validates everything.
const schema = z.object({
  title: z.string().trim().min(1, 'Enter a title').max(200, 'Keep the title under 200 characters'),
  status: z.enum(STATUSES),
  priority: z.enum(PRIORITIES),
  dueDate: z.string(), // "" or "YYYY-MM-DD" from <input type="date">
  tags: z
    .string()
    .refine((v) => parseTags(v).length <= 10, 'Use at most 10 tags')
    .refine((v) => parseTags(v).every((t) => t.length <= 30), 'Each tag must be 30 characters or less'),
})
type FormValues = z.infer<typeof schema>

/**
 * A due date is a calendar day, so store the END of that day in the user's
 * timezone: the task only becomes overdue once the day is over.
 */
function fromDateInput(value: string): string | null {
  if (!value) return null
  const [y, m, d] = value.split('-').map(Number)
  return new Date(y, m - 1, d, 23, 59, 59, 999).toISOString()
}

function toDateInput(iso: string | null): string {
  if (!iso) return ''
  const date = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function toFormValues(task?: Task): FormValues {
  return {
    title: task?.title ?? '',
    status: task?.status ?? 'todo',
    priority: task?.priority ?? 'medium',
    dueDate: toDateInput(task?.dueDate ?? null),
    tags: task?.tags.join(', ') ?? '',
  }
}

function toInput(values: FormValues): Required<TaskInput> {
  return {
    title: values.title,
    status: values.status,
    priority: values.priority,
    dueDate: fromDateInput(values.dueDate),
    tags: parseTags(values.tags),
  }
}

/** Only the fields that changed, so an unchanged save sends nothing. */
function diff(before: Required<TaskInput>, after: Required<TaskInput>): Partial<TaskInput> {
  const changed: Partial<TaskInput> = {}
  if (after.title !== before.title) changed.title = after.title
  if (after.status !== before.status) changed.status = after.status
  if (after.priority !== before.priority) changed.priority = after.priority
  if (toDateInput(after.dueDate) !== toDateInput(before.dueDate)) changed.dueDate = after.dueDate
  if (after.tags.join(',') !== before.tags.join(',')) changed.tags = after.tags
  return changed
}

const statusItems = STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }))
const priorityItems = PRIORITIES.map((value) => ({ value, label: PRIORITY_LABEL[value] }))

/** Create (no `task`) or edit (with `task`) in one dialog. */
export function TaskFormDialog({
  open,
  onOpenChange,
  task,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  task?: Task
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{task ? 'Edit task' : 'New task'}</DialogTitle>
          <DialogDescription>
            {task ? 'Change the details and save.' : 'It will be added to your own tasks.'}
          </DialogDescription>
        </DialogHeader>
        {/* Keyed so the form starts fresh for each task. */}
        <TaskForm key={task?.id ?? 'new'} task={task} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  )
}

function TaskForm({ task, onDone }: { task?: Task; onDone: () => void }) {
  const create = useCreateTask()
  const update = useUpdateTask()
  const [serverError, setServerError] = useState<string | null>(null)

  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: toFormValues(task),
    mode: 'onTouched',
  })

  const onSubmit = async (values: FormValues) => {
    setServerError(null)
    const input = toInput(values)
    try {
      if (!task) {
        await create.mutateAsync(input)
      } else {
        const changes = diff(toInput(toFormValues(task)), input)
        if (Object.keys(changes).length > 0) {
          await update.mutateAsync({ id: task.id, input: changes })
        }
      }
      onDone()
    } catch (error) {
      setServerError(writeErrorMessage(error))
    }
  }

  const fieldError = (name: keyof FormValues) =>
    errors[name] && (
      <p id={`task-${name}-error`} className="text-sm text-destructive">
        {errors[name]?.message}
      </p>
    )
  const describedBy = (name: keyof FormValues) =>
    errors[name] ? `task-${name}-error` : undefined

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
      {serverError && (
        <Alert variant="destructive" role="alert">
          <AlertDescription>{serverError}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-2">
        <Label htmlFor="task-title">Title</Label>
        <Input
          id="task-title"
          autoFocus
          autoComplete="off"
          maxLength={200}
          aria-invalid={!!errors.title}
          aria-describedby={describedBy('title')}
          {...register('title')}
        />
        {fieldError('title')}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="grid gap-2">
          <Label htmlFor="task-status">Status</Label>
          <Controller
            control={control}
            name="status"
            render={({ field }) => (
              <Select
                items={statusItems}
                value={field.value}
                onValueChange={(v) => field.onChange(v as TaskStatus)}
              >
                <SelectTrigger id="task-status" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {statusItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>

        <div className="grid gap-2">
          <Label htmlFor="task-priority">Priority</Label>
          <Controller
            control={control}
            name="priority"
            render={({ field }) => (
              <Select
                items={priorityItems}
                value={field.value}
                onValueChange={(v) => field.onChange(v as TaskPriority)}
              >
                <SelectTrigger id="task-priority" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {priorityItems.map((item) => (
                    <SelectItem key={item.value} value={item.value}>
                      {item.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </div>
      </div>

      <div className="grid gap-2">
        <Label htmlFor="task-due">
          Due date <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input id="task-due" type="date" {...register('dueDate')} />
      </div>

      <div className="grid gap-2">
        <Label htmlFor="task-tags">
          Tags <span className="font-normal text-muted-foreground">(optional)</span>
        </Label>
        <Input
          id="task-tags"
          placeholder="bug, frontend"
          autoComplete="off"
          spellCheck={false}
          aria-invalid={!!errors.tags}
          aria-describedby={describedBy('tags') ?? 'task-tags-hint'}
          {...register('tags')}
        />
        {fieldError('tags') ?? (
          <p id="task-tags-hint" className="text-sm text-muted-foreground">
            Separate tags with commas.
          </p>
        )}
      </div>

      <DialogFooter>
        <DialogClose render={<Button type="button" variant="outline" />}>Cancel</DialogClose>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting && <Loader2Icon className="animate-spin" aria-hidden />}
          {task ? 'Save changes' : 'Create task'}
        </Button>
      </DialogFooter>
    </form>
  )
}
