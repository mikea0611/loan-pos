import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import assert from 'node:assert/strict'
const migrations='supabase/migrations'
const names=readdirSync(migrations).filter(n=>/^20261229000[1-4]00_loan_pos_.*\.sql$/.test(n)).sort()
assert.equal(names.length,4,'All four Phase 7 migrations are required')
const [schema,operations,views,admin]=names.map(name=>readFileSync(join(migrations,name),'utf8'))
const expected='borrowers borrower_documents loans installments payments payment_allocations advance_allocations advance_recognitions payment_adjustments payment_adjustment_items payment_receipts early_settlements settlement_items settlement_adjustments financial_transactions financial_transaction_items financial_adjustments expense_categories financial_documents reconciliations reconciliation_count_items reconciliation_resolutions reconciliation_adjustments settings setting_changes payment_methods notification_preferences notifications reminders import_batches import_records import_issues legacy_excel_records backup_records restore_records activity_logs'.split(' ')
assert.deepEqual([...schema.matchAll(/^create table public\.(\w+)\s*\(/gm)].map(m=>m[1]).sort(),expected.sort(),'36 logical table names match the retrieved ERD')
const policyLoop=schema.slice(schema.indexOf('foreach t in array'),schema.indexOf('end loop;'))
for(const table of expected) assert.ok(policyLoop.includes("'" + table + "'"),'Missing policy coverage for '+table)
for(const sql of [schema,operations,views,admin]){
 assert.match(sql,/\bbegin;/i)
 assert.match(sql,/\bcommit;\s*$/i)
 assert.equal((sql.match(/\$\$/g)||[]).length%2,0,'Unbalanced dollar quote delimiters')
 assert.doesNotMatch(sql,/\b(drop table|truncate table)\b/i)
}
const adapter=readFileSync('src/features/database/api/loan-pos-api.ts','utf8')
for(const m of adapter.matchAll(/'(lp_[a-z_]+)'/g)) assert.ok((schema+operations+admin).includes('function public.'+m[1]+'('),'RPC not declared: '+m[1])
assert.equal((views.match(/security_invoker=true/g)||[]).length,4)
assert.match(operations,/pg_advisory_xact_lock/)
assert.match(operations,/deferrable initially deferred/)
const tests=readdirSync('supabase/tests').filter(n=>/^0[123]_(schema_security|operations|administration)\.test\.sql$/.test(n))
assert.equal(tests.length,3)
for(const f of tests){const s=readFileSync(join('supabase/tests',f),'utf8');assert.match(s,/select \* from finish\(\);/);assert.match(s,/rollback;\s*$/)}
console.log('Phase 7 package structure verified: 36 tables, four migrations, four invoker views, three SQL suites, adapter RPC names. This is not a SQL execution test.')
