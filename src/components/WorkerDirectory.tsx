import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../context/AuthContext'
import { authApi } from '../services/authApi'

export function WorkerDirectory() {
  const { user, token } = useAuth()
  const [search, setSearch] = useState('')
  const directory = useQuery({
    queryKey: ['worker-directory', user?.organizationId, user?.id],
    enabled: !!token && user?.role === 'MANAGER',
    queryFn: () => authApi.listMembers(token!, 'WORKER'),
  })
  const term = search.trim().toLowerCase()
  const workers = (directory.data ?? []).filter(
    (person) =>
      person.role === 'WORKER' &&
      [person.name, person.email].some((value) =>
        value.toLowerCase().includes(term),
      ),
  )
  return (
    <section className="worker-directory">
      <h1>Workers</h1>
      <p>Worker accounts visible to you in this workspace.</p>
      <label>
        Search by name or email
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {directory.isPending ? (
        <p role="status">Loading workers…</p>
      ) : directory.isError ? (
        <div role="alert">
          Could not load workers.{' '}
          <button onClick={() => void directory.refetch()}>Retry</button>
        </div>
      ) : workers.length === 0 ? (
        <p role="status">
          {term ? 'No matching workers.' : 'No workers assigned to you yet.'}
        </p>
      ) : (
        <>
          <p role="status">
            {workers.length} {workers.length === 1 ? 'worker' : 'workers'}
          </p>
          <ul>
            {workers.map((person) => (
              <li key={person.id}>
                <div>
                  <strong>{person.name}</strong>
                  <small>{person.email}</small>
                </div>
                <span data-active={person.status === 'Active'}>
                  {person.status}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
