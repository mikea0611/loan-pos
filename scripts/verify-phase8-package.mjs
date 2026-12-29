import { readFileSync,existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const root='supabase/migrations/'
const previous=['20261229000200_loan_pos_operations.sql','20261229000400_loan_pos_administration.sql'].map(f=>readFileSync(root+f,'utf8')).join('\n')
const sql=readFileSync(root+'20261229000500_loan_pos_integration.sql','utf8')
const mapped=[...sql.matchAll(/return public\.(lp_\w+)\(([\s\S]*?)\);/g)]
assert.equal(mapped.length,17)
for(const [,fn,args] of mapped){
 const sig=previous.match(new RegExp('create function public\\.'+fn+'\\(([\\s\\S]*?)\\)\\s*returns','i'))
 assert.ok(sig,'Missing Phase 7 RPC '+fn)
 const keys=(source,re)=>[...source.matchAll(re)].map(m=>m[1]).sort()
 assert.deepEqual(keys(args,/\b(p_\w+)\s*=>/g),keys(sig[1],/\b(p_\w+)\s+(?:uuid|text|numeric|integer|int|boolean|date|jsonb)\b/g),fn)
}
const client=readFileSync('src/features/database/live/live-api.ts','utf8')
for(const name of ['lp_workspace_snapshot','lp_preview_command','lp_commit_command']) {
 assert.ok(sql.includes('function public.'+name+'('))
 assert.ok(client.includes("'"+name+"'"))
}
assert.ok(existsSync('supabase/tests/04_backend_integration.test.sql'))
assert.ok(existsSync('tests/unit/backend-integration.test.ts'))
assert.ok(readFileSync('src/main.tsx','utf8').includes("MODE === 'local-db'"))
console.log('Phase 8 package verified: 17 matched RPC signatures, three integration endpoints, explicit local mode, SQL and client test files. Static verification only.')
