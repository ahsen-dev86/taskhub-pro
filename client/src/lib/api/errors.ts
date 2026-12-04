import { isAxiosError } from 'axios'
import type { ApiErrorBody } from './types'

export function getStatus(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined
}

/** A message that's safe and useful to show the user. */
export function getErrorMessage(error: unknown): string {
  if (isAxiosError<ApiErrorBody>(error)) {
    if (!error.response) return "Can't reach the server. Check your connection."
    const body = error.response.data
    if (body?.details?.length) return body.details.join('. ')
    if (body?.message) return body.message
  }
  return 'Something went wrong. Try again.'
}
