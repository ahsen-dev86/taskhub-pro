import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PAGE_SIZES } from './task-labels'

/**
 * Cursor pagination has no page numbers or total count (counting a large
 * collection on every request is expensive): just Previous / Next.
 */
export function TaskPagination({
  count,
  limit,
  prevCursor,
  nextCursor,
  onPage,
  onLimit,
}: {
  count: number
  limit: number
  prevCursor: string | null
  nextCursor: string | null
  onPage: (cursor: string) => void
  onLimit: (limit: number) => void
}) {
  const items = PAGE_SIZES.map((n) => ({ value: String(n), label: String(n) }))

  return (
    <nav aria-label="Pagination" className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>Rows per page</span>
        <Select
          items={items}
          value={String(limit)}
          onValueChange={(value) => onLimit(Number(value))}
        >
          <SelectTrigger size="sm" aria-label="Rows per page" className="w-18">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.value} value={item.value}>
                {item.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <span aria-live="polite">
          {count} {count === 1 ? 'task' : 'tasks'} on this page
        </span>
      </div>

      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={!prevCursor}
          onClick={() => prevCursor && onPage(prevCursor)}
        >
          <ChevronLeftIcon aria-hidden />
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!nextCursor}
          onClick={() => nextCursor && onPage(nextCursor)}
        >
          Next
          <ChevronRightIcon aria-hidden />
        </Button>
      </div>
    </nav>
  )
}
