import { apiClient } from './client'

export interface HealthResponse {
  status: string
  database: string
  timestamp: string
}

export async function fetchHealth(): Promise<HealthResponse> {
  const { data } = await apiClient.get<HealthResponse>('/health')
  return data
}
