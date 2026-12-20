import { useAuth } from '../../context/AuthContext'
import { USE_MOCK } from './api/client'
import { useSyncExternalStore } from 'react'
import { db } from './mock/db'
import type { User } from './types'

// Opens as the Manager, as in the design. For testing other roles add ?role=supervisor or ?role=admin to the address.
const ROLE_PARAMS: Record<string, string> = { admin: 'u-admin', manager: 'u-manager', supervisor: 'u-supervisor' }
let currentId = ROLE_PARAMS[new URLSearchParams(window.location.search).get('role') ?? ''] ?? 'u-manager'
const listeners = new Set<() => void>()

export const getSessionUser = (): User => db.users.find((u) => u.id === currentId) ?? db.users[0]

export function setSessionUser(id: string) {
  currentId = id
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useSessionUser(): User {
  const { user } = useAuth()
  const preview = useSyncExternalStore(subscribe, getSessionUser)
  if (USE_MOCK) return preview
  if (!user) throw new Error('Sign in to view operations')
  return { id:user.id, name:user.name, role:user.role === 'COMPANY_ADMIN' ? 'ADMIN' : user.role }
}
