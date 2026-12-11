import { queryOptions } from '@tanstack/react-query'
import { getApiHello } from '#/lib/api'

export const apiHelloQuery = queryOptions({
  queryKey: ['api', 'hello'],
  queryFn: () => getApiHello(),
})
