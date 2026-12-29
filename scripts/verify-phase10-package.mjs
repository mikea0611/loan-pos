import assert from 'node:assert/strict'
import { readFileSync, existsSync, readdirSync } from 'node:fs'
const file = path => readFileSync(path,'utf8')
const root='src/features/database/integration/'
const layout=file('src/layouts/AppLayout.tsx')
const workspace=file(root+'IntegratedWorkspace.tsx')
const dashboard=file(root+'IntegratedDashboard.tsx')
const entry=file('src/features/database/live/LiveApp.tsx')
const form=file(root+'IntegratedCommand.tsx')
assert.ok(layout.includes('Sidebar') && layout.includes('Header'))
assert.ok(workspace.includes('<AppLayout/>'))
assert.ok(entry.includes('IntegratedWorkspace'))
for (const route of ['borrowers','borrowers/:borrowerCode','loans','collections','payments','capital-cash-flow','reports','settings']) assert.ok(workspace.includes('path="'+route+'"'),route)
for (const name of ['DashboardHeader','DashboardQuickActions','DashboardSummaryCards','DashboardCapitalRecovery','DashboardCollectionsChart','DashboardTodayCollections','DashboardOverduePayments','DashboardRecentActivity','DashboardFinancialWarnings']) assert.ok(dashboard.includes('<'+name),name)
assert.ok(form.includes('connection.api.review')&&form.includes('connection.api.commit')&&form.includes('getIntent'))
assert.ok(workspace.includes('connection.api.snapshot')&&workspace.includes('connection.api.isOwner'))
for(const filename of readdirSync(root).filter(f=>/\.tsx?$/.test(f))) {
  const source=file(root+filename)
  assert.ok(!source.includes('MockData')&&!source.includes('useBorrowers(')&&!source.includes('usePayments('),filename+' uses demo data')
  assert.ok(!source.includes('client.from('),filename+' contains direct table DML/query')
}
// This validates static wiring, not the PostgreSQL execution or browser runtime.
for(const path of ['scripts/Start_Phase9_Local.ps1','scripts/Start_Phase10_Local.ps1']) {
  assert.ok(existsSync(path))
  assert.ok([...readFileSync(path)].every(b=>b<128),path+' must be ASCII for Windows PowerShell 5.1')
}
for(const path of ['tests/unit/phase10-integration.test.ts','tests/unit/phase10-workspace.test.ts','tests/fixtures/phase10-snapshot.ts'])assert.ok(existsSync(path),path)
const migrations=readdirSync('supabase/migrations').filter(p=>/^20261229000.*_loan_pos_.*\.sql$/.test(p))
assert.equal(migrations.length,6)
console.log('Phase 10 package verified: eight original routes plus dashboard, nine original dashboard components, owner-only snapshot and reviewed RPC commands, six existing migrations, ASCII startup scripts.')
