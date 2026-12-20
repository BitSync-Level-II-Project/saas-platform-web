import { useState } from 'react'
import { useUnreadCount } from './api/hooks'
import { USE_MOCK } from './api/client'
import type { AlertsTab, Nav } from './navigation'
import { AlertsPage } from './pages/AlertsPage'
import { RuleEditorPage } from './pages/RuleEditorPage'
import { AlertDetailsPage } from './pages/AlertDetailsPage'
import { AuditLogPage } from './pages/AuditLogPage'
import { NotificationsPage } from './pages/NotificationsPage'
import { Toaster } from './parts/Toaster'
import { useSessionUser } from './session'
import { canViewAudit } from './lib/permissions'
import './alerts.css'
import './operations.css'

type Screen =
  | { page: 'alerts'; tab?: AlertsTab }
  | { page: 'detail'; id: string }
  | { page: 'rule'; id?: string }
  | { page: 'inbox' }
  | { page: 'audit' }

export function Operations({ auditAllowed }: { auditAllowed: boolean }) {
  const [view, setView] = useState<Screen>({ page: 'alerts' })
  const user = useSessionUser()
  const count = useUnreadCount()
  const audit = auditAllowed && canViewAudit(user.role)
  const nav: Nav = {
    openAlerts: (tab) => setView({ page: 'alerts', tab }),
    openAlert: (id) => setView({ page: 'detail', id }),
    openRule: (id) => setView({ page: 'rule', id }),
    openAudit: () => {
      if (audit) setView({ page: 'audit' })
    },
    openNotifications: () => setView({ page: 'inbox' }),
  }
  return (
    <div className="alerts-module">
      <nav className="operations-nav" aria-label="Operational alerts">
        <button
          onClick={() => nav.openAlerts()}
          aria-pressed={
            view.page === 'alerts' ||
            view.page === 'detail' ||
            view.page === 'rule'
          }
        >
          Alerts &amp; rules
        </button>
        <button
          onClick={nav.openNotifications}
          aria-pressed={view.page === 'inbox'}
        >
          Inbox {count.data ? '(' + count.data.count + ')' : ''}
        </button>
        {audit && (
          <button onClick={nav.openAudit} aria-pressed={view.page === 'audit'}>
            Operational audit
          </button>
        )}
        {USE_MOCK && <strong>Sample data</strong>}
      </nav>
      {view.page === 'alerts' && (
        <AlertsPage key={view.tab} nav={nav} initialTab={view.tab} />
      )}
      {view.page === 'rule' && <RuleEditorPage id={view.id} nav={nav} />}
      {view.page === 'detail' && <AlertDetailsPage id={view.id} nav={nav} />}
      {view.page === 'inbox' && <NotificationsPage nav={nav} />}
      {view.page === 'audit' && audit && <AuditLogPage nav={nav} />}
      <Toaster />
    </div>
  )
}
