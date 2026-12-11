import type { ApiHello } from '#/lib/api'

export function ApiStatus({ data }: { data: ApiHello | { error: string } }) {
  if ('error' in data) {
    return <p className="text-destructive">{data.error}</p>
  }
  return (
    <div className="space-y-1">
      <p>{data.message}</p>
      <p className="text-muted-foreground text-sm">{data.postgres}</p>
    </div>
  )
}
