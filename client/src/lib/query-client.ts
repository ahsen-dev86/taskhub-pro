import { QueryClient } from '@tanstack/react-query'
import { getStatus } from './api/errors'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      // Retry network blips and 5xx; a 4xx won't fix itself on retry.
      retry: (failureCount, error) => {
        const status = getStatus(error)
        return (status === undefined || status >= 500) && failureCount < 2
      },
    },
  },
})
