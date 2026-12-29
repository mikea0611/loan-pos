import assert from 'node:assert/strict'
import { readFileSync, existsSync } from 'node:fs'
const sql = readFileSync('supabase/migrations/20261229000600_loan_pos_workflow_hardening.sql','utf8')
const client = readFileSync('src/features/database/live/live-commands.ts','utf8')
const api = readFileSync('src/features/database/live/live-api.ts','utf8')
const actions=['plan_settlement','complete_settlement','cancel_settlement','reverse_settlement','adjust_payment','adjust_finance','adjust_count']
for(const action of actions){
 assert.ok(sql.includes("when '"+action+"'"),'missing dispatcher action '+action)
 assert.ok(client.includes("name:'"+action+"'"),'missing client action '+action)
}
const tables=[...api.match(/export const tableNames = \[([\s\S]*?)\] as const/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1])
const snap=[...sql.match(/foreach t in array array\[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(m=>m[1])
assert.deepEqual(tables.sort(),snap.sort(),'snapshot table mismatch')
assert.ok(sql.includes('enable row level security'))
assert.ok(sql.includes('revoke all on all functions in schema loan_pos_private'))
assert.ok(sql.includes('public.lp_record_financial_transaction'))
assert.ok(sql.includes('public.lp_record_payment'))
assert.ok(sql.trim().startsWith('begin;')&&sql.trim().endsWith('commit;'))
assert.equal((sql.match(/\$\$/g)||[]).length%2,0)
for(const file of ['tests/unit/workflow-hardening.test.ts','tests/unit/backend-integration.test.ts','supabase/tests/05_workflow_hardening.test.sql','scripts/Start_Phase9_Local.ps1'])assert.ok(existsSync(file),file)
console.log('Phase 9 package verified: '+actions.length+' guarded actions; '+tables.length+' matched snapshot tables; test files present. Static verification only.')
