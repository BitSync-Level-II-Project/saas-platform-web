import React, { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export const AlertsPage: React.FC = () => {
  const { alerts, resolveAlert } = useAuth();
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  const handleResolve = async (id: string) => {
    setResolvingId(id);
    await resolveAlert(id);
    setResolvingId(null);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Account Alerts</h1>
        <p className="text-sm text-slate-500 mt-1">
          Live identity, access control, and member activation alerts from Supabase.
        </p>
      </div>

      <div className="space-y-4">
        {alerts.length === 0 ? (
          <div className="bg-white border border-slate-200/90 rounded-2xl p-10 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto" />
            <h3 className="text-sm font-semibold text-slate-800">All clear</h3>
            <p className="text-xs text-slate-500">
              No account alerts have been recorded for this organization yet.
            </p>
          </div>
        ) : (
          alerts.map((alert) => (
            <div
              key={alert.id}
              className={`bg-white border rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
                alert.status === 'Open' ? 'border-amber-200/90' : 'border-slate-200/80 opacity-75'
              }`}
            >
              <div className="flex items-start gap-4">
                <div
                  className={`p-2.5 rounded-xl shrink-0 mt-0.5 ${
                    alert.status === 'Open'
                      ? 'bg-amber-50 text-amber-600'
                      : 'bg-slate-100 text-slate-400'
                  }`}
                >
                  {alert.status === 'Open' ? (
                    <AlertTriangle className="w-5 h-5" />
                  ) : (
                    <ShieldAlert className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">{alert.title}</h3>
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                        alert.status === 'Open'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}
                    >
                      {alert.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{alert.description}</p>
                  <p className="text-[11px] text-slate-400 mt-2">{formatTimestamp(alert.timestamp)}</p>
                </div>
              </div>

              {alert.status === 'Open' && (
                <button
                  type="button"
                  disabled={resolvingId === alert.id}
                  onClick={() => handleResolve(alert.id)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                >
                  {resolvingId === alert.id ? 'Resolving...' : 'Mark Resolved'}
                </button>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
};
