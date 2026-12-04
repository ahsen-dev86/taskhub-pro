import { TagIcon, XIcon } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'

/**
 * Add a tag with Enter. It's a real <form>, so the browser's own implicit
 * submission handles Enter, which is IME-safe (no custom keydown handler
 * that could fire while someone is still composing CJK text).
 */
export function TagFilter({
  tags,
  onAdd,
  onRemove,
}: {
  tags: string[]
  onAdd: (tags: string[]) => void
  onRemove: (tag: string) => void
}) {
  const [text, setText] = useState('')

  const add = (event: FormEvent) => {
    event.preventDefault()
    const incoming = text
      .split(',')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
    if (incoming.length) onAdd(incoming)
    setText('')
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <form onSubmit={add} className="relative" aria-label="Filter by tag">
        <TagIcon
          className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
          aria-hidden
        />
        <Input
          aria-label="Add a tag filter, then press Enter"
          placeholder="Tag + Enter"
          value={text}
          onChange={(e) => setText(e.target.value)}
          className="w-36 pl-8"
          spellCheck={false}
          enterKeyHint="done"
        />
      </form>
      {tags.map((tag) => (
        <Badge key={tag} variant="outline" className="gap-1 pr-1">
          #{tag}
          <button
            type="button"
            onClick={() => onRemove(tag)}
            className="rounded-sm p-0.5 hover:bg-muted"
            aria-label={`Remove tag filter ${tag}`}
          >
            <XIcon className="size-3" aria-hidden />
          </button>
        </Badge>
      ))}
    </div>
  )
}
