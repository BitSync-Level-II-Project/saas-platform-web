# Operational alerts in the manager portal

Use the API branch `feature/alerts-audit-integration` and the team login. Start the API on port 3000 and run `npm ci` and `npm run dev` in the web repository. The local Vite proxy forwards requests to the API. Leave `VITE_USE_MOCK` unset or set it to `false`. Only an explicit `true` selects sample alerts data.

1. Sign in as a manager with alerts and audit visibility. Open **Workers** and search the permitted accounts by name or email. This directory is read-only.
2. Open **Alerts & rules** and select **Rules**. The separate **Alerts** menu contains the team's account activity.
3. In an isolated test workspace, save a template with a numeric field keyed `temperature`. Create a rule for that field, any template and all sites. Choose GT, 80, high severity and supervisor plus manager notifications.
4. Reload, reopen the rule, change the threshold to 82 and save. In development, open the Alerts tab and send an unscoped test reading of 85. This creates real records in the selected workspace.
5. Acknowledge, escalate with a reason and resolve with a note. Check the operational inbox and mark it read.
6. Delete the rule with a reason. Verify the rule leaves the live list and the operational audit retains its history.

Worker account changes, task assignment and device implementation are outside this feature branch's changes.

## Folders

    types.ts            shared types
    navigation.ts       the callbacks pages use to move around
    session.ts          stand-in for the signed-in user (swap for the real login hook)
    lib/                rule evaluation, formatting, labels, permissions
    mock/               sample database, rule engine, endpoint handlers
    api/alertsApi.ts    one function per endpoint (sample data now, real API when ready)
    api/hooks.ts        data hooks (@tanstack/react-query)
    parts/              badges, table, dialogs, form field, toast, bell, banner, simulate panel
    pages/              Alerts, RulesTab, RuleEditor, AlertDetails, AuditLog, Notifications
