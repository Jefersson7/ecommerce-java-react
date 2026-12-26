import { apiClient } from './client'
import type { Role } from './auth'

export interface UserSummary {
  id: number
  name: string
  email: string
  role: Role
  active: boolean
  createdAt: string
}

export interface UserPage {
  content: UserSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export interface UsersQuery {
  search?: string
  role?: Role
  active?: boolean
  page?: number
  size?: number
}

export interface CreateUserInput {
  name: string
  email: string
  password: string
  role: Role
}

export interface UpdateUserInput {
  name: string
  email: string
  role: Role
}

export async function fetchUsers(query: UsersQuery = {}): Promise<UserPage> {
  const params: Record<string, string | number | boolean> = {}
  if (query.search) {
    params.search = query.search
  }
  if (query.role !== undefined) {
    params.role = query.role
  }
  if (query.active !== undefined) {
    params.active = query.active
  }
  if (query.page !== undefined) {
    params.page = query.page
  }
  if (query.size !== undefined) {
    params.size = query.size
  }
  const { data } = await apiClient.get<UserPage>('/users', { params })
  return data
}

export async function deactivateUser(id: string | number): Promise<UserSummary> {
  const { data } = await apiClient.post<UserSummary>(`/users/${id}/deactivate`)
  return data
}

export async function createUser(input: CreateUserInput): Promise<UserSummary> {
  const { data } = await apiClient.post<UserSummary>('/users', input)
  return data
}

export async function activateUser(id: string | number): Promise<UserSummary> {
  const { data } = await apiClient.post<UserSummary>(`/users/${id}/activate`)
  return data
}

export async function updateUser(id: string | number, input: UpdateUserInput): Promise<UserSummary> {
  const { data } = await apiClient.put<UserSummary>(`/users/${id}`, input)
  return data
}
