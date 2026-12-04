import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import type { TaskScope } from '@/lib/api/types'
import { SCOPE_LABEL } from './task-labels'

/** Only the scopes the role may use are offered (the server enforces it too). */
export function ScopeTabs({
  scopes,
  value,
  onChange,
}: {
  scopes: TaskScope[]
  value: TaskScope
  onChange: (scope: TaskScope) => void
}) {
  if (scopes.length < 2) return null
  return (
    <Tabs value={value} onValueChange={(v) => onChange(v as TaskScope)}>
      <TabsList aria-label="Which tasks to show">
        {scopes.map((scope) => (
          <TabsTrigger key={scope} value={scope}>
            {SCOPE_LABEL[scope]}
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  )
}
