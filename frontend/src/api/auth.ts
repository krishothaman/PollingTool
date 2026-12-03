import type { User } from '../types/api'
import { apiRequest } from './client'

export const signup = (name: string, email: string, password: string) =>
  apiRequest<{ user: User }>('/auth/signup', { method: 'POST', body: { name, email, password } }).then((r) => r.user)

export const login = (email: string, password: string) =>
  apiRequest<{ user: User }>('/auth/login', { method: 'POST', body: { email, password } }).then((r) => r.user)

export const logout = () => apiRequest<void>('/auth/logout', { method: 'POST' })

export const me = () => apiRequest<{ user: User }>('/auth/me').then((r) => r.user)
