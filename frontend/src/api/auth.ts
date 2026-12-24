import { apiClient } from './client'

export type Role = 'CUSTOMER' | 'ADMIN'

export interface AuthUser {
  id: number
  name: string
  email: string
  role: Role
}

export interface RegisterPayload {
  name: string
  email: string
  password: string
}

export interface LoginPayload {
  email: string
  password: string
}

export async function registerUser(payload: RegisterPayload): Promise<AuthUser> {
  const { data } = await apiClient.post<AuthUser>('/auth/register', payload)
  return data
}

export async function loginUser(payload: LoginPayload): Promise<AuthUser> {
  const { data } = await apiClient.post<{ user: AuthUser }>('/auth/login', payload)
  return data.user
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  const { data } = await apiClient.get<AuthUser>('/auth/me')
  return data
}

export async function logoutUser(): Promise<void> {
  await apiClient.post('/auth/logout')
}
