import axios from 'axios'

interface ApiProblem {
  title?: string
  detail?: string
}

export function getErrorMessage(
  error: unknown,
  fallback = 'Something went wrong. Please try again.',
): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as ApiProblem | undefined
    if (data?.detail) {
      return data.detail
    }
    if (data?.title) {
      return data.title
    }
    if (!error.response) {
      return 'Unable to reach the server. Check your connection and try again.'
    }
  }
  return fallback
}

export function isNotFoundError(error: unknown): boolean {
  return axios.isAxiosError(error) && error.response?.status === 404
}
