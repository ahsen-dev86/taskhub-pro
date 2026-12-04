import { SearchIcon } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'

const DEBOUNCE_MS = 300

/**
 * Typing updates local state instantly; the URL (and so the API call) only
 * changes once the user pauses for 300 ms, instead of once per keystroke.
 */
export function SearchInput({
  value,
  onCommit,
}: {
  value: string
  onCommit: (q: string) => void
}) {
  const [text, setText] = useState(value)
  const [prevValue, setPrevValue] = useState(value)
  const timer = useRef<number | undefined>(undefined)

  // The URL value changed (our own commit, "Clear filters", back button):
  // adopt it. React's "adjust state when a prop changes" pattern.
  if (value !== prevValue) {
    setPrevValue(value)
    if (value !== text.trim()) setText(value)
  }

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const onChange = (next: string) => {
    setText(next)
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => onCommit(next.trim()), DEBOUNCE_MS)
  }

  return (
    <div className="relative w-full sm:w-64">
      <SearchIcon
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden
      />
      <Input
        type="search"
        aria-label="Search tasks by title"
        placeholder="Search titles"
        value={text}
        onChange={(e) => onChange(e.target.value)}
        className="pl-8"
        spellCheck={false}
        enterKeyHint="search"
      />
    </div>
  )
}
