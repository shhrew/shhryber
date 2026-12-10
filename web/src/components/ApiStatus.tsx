import type { ApiHello } from '#/lib/api'

export function ApiStatus({ data }: { data: ApiHello | { error: string } }) {
  if ('error' in data) {
    return <p className="text-red-600">{data.error}</p>
  }
  return (
    <div className="space-y-1">
      <p className="text-green-700">{data.message}</p>
      <p className="text-sm text-gray-500">{data.postgres}</p>
    </div>
  )
}
