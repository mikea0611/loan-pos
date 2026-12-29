import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, readdirSync } from 'node:fs'

const unchanged = {
  "src/layouts/AppLayout.tsx": "fd278f576b927aba015e3e948fc957fff8350e57b7e9625a811e7057bc30076f",
  "src/layouts/Sidebar.tsx": "baaa1f6ad809b7905b21140219eeea39527efe78beba418cdc4daec3f2eaaa7d",
  "src/layouts/Header.tsx": "2c026edb4e3e2c5ca49e9d8a64e5617320f559f99dc80b5baa7cb1121b3ab37e",
  "src/index.css": "7b05b15f375dd7efe2f6a6474794153a937fbd82ba4f2bf333094d7fca0d3f08",
  "src/App.tsx": "8cbb08cb65a846c01b4a0eae690d0e42063602e988e626df981ae319fc2e73e0",
  "src/routes/navigation.ts": "f3bebe7409d072f3a586f43a7afd853c68abd81e3d00268caa38a1c040b26401",
  "src/features/database/live/live.css": "411f52b7be93a61c77e425e8867834e24f406f1cc8c8ca9824d13dcfe9288bba",
  "src/features/dashboard/components/DashboardActivityItem.tsx": "f61dd42bca0b91de742432f9972548ca477c0c245f92452a8e390eb86a303bc1",
  "src/features/dashboard/components/DashboardCapitalRecovery.tsx": "c8a26b858b88b47a1f10a719361ebc9ceea93297bdd5fefd009364206a3eda52",
  "src/features/dashboard/components/DashboardCollectionItem.tsx": "9138eb8493207c72dcd4bcd34eacfe5067f9eeb5f8655b57df826190b6d11f8b",
  "src/features/dashboard/components/DashboardCollectionsChart.tsx": "a87c824bde202b1b8ecb654f5085bccada7cfa4e9e15778f78e9812e422f92cb",
  "src/features/dashboard/components/DashboardFinancialWarnings.tsx": "1e8dc94c3efea3aa198d7fa727202a5d9bc290812d78bef9ef01d6860c239574",
  "src/features/dashboard/components/DashboardHeader.tsx": "cff2f1695370964c7fe5b4bc7718ba203a14f21f5069fa38521d77a14b2ae8dd",
  "src/features/dashboard/components/DashboardOverduePayments.tsx": "ed0af20732005266e30d1f11733488b14e372c4f4dc1f974210a835a0617f8c7",
  "src/features/dashboard/components/DashboardQuickActions.tsx": "ce7631fb86f2eec956fe444a12a1d64c6e49ad33dc0afb74c1ef184d19e7b4f0",
  "src/features/dashboard/components/DashboardRecentActivity.tsx": "efdd6dd63bab7ccf47ed72504db25cddac4752a2f4bc82c77ebe6619ebe77275",
  "src/features/dashboard/components/DashboardSummaryCards.tsx": "f75439ca6152891eef6954e921411c677333a23485dad055c0782ab85fc75444",
  "src/features/dashboard/components/DashboardTodayCollections.tsx": "5ae6d6a0705bfdaa95794ef17403526149db77ddaf89d9519e29c36acde965ff",
  "supabase/migrations/20261229000100_loan_pos_schema.sql": "12041669bbce0e0f1be023f7c6a3f1e8a3fce6df8bad1b6222195e25cd213926",
  "supabase/migrations/20261229000200_loan_pos_operations.sql": "ee418f0a41fd7081cdd6d84510984d5147d6a6e3aa12808ce0b02c0b0295aafd",
  "supabase/migrations/20261229000300_loan_pos_read_models.sql": "c6c211bb6c10d871355efebd6d59814675435cdb5d5623996b3ccaf926230817",
  "supabase/migrations/20261229000400_loan_pos_administration.sql": "a0e8d7dac389102de01f24bd138ed9424dd9cbf6cd1d99e745f70f3becee04b1",
  "supabase/migrations/20261229000500_loan_pos_integration.sql": "a8db0cf93661eca184bb9791621551355349b248ae41fd597b0fc45f73060b40",
  "supabase/migrations/20261229000600_loan_pos_workflow_hardening.sql": "5e16bf479ff5f73136c20d42e4119f4b7db59cb4435d1fc49371f361312ccffc"
}
for (const [path, hash] of Object.entries(unchanged)) {
  assert.ok(existsSync(path), 'Missing original source: '+path)
  const normalized = readFileSync(path,'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  assert.equal(createHash('sha256').update(normalized).digest('hex'),hash,'Original design or migration changed: '+path)
}
assert.equal(readdirSync('supabase/migrations').filter(p=>p.endsWith('.sql')).length,6)
for (const path of [
  'scripts/Verify_Phase11.ps1','scripts/Test_Phase11_Database.ps1','scripts/Test_Phase11_Browser.ps1',
  'scripts/Start_Phase9_Local.ps1','scripts/Start_Phase10_Local.ps1'
]) assert.ok([...readFileSync(path)].every(byte=>byte<128),path+' must be ASCII for Windows PowerShell 5.1')
const sql = readFileSync('supabase/tests/06_system_qa.test.sql','utf8')
assert.match(sql,/\bbegin;/i)
assert.match(sql,/\brollback;\s*$/i)
assert.match(sql,/run_due_advances_worker/)
for(const path of ['tests/unit/phase11-security.test.ts','tests/unit/phase11-session.test.ts','tests/e2e/phase11-local.spec.ts','playwright.phase11.config.ts']) assert.ok(existsSync(path),path)
const pkg = JSON.parse(readFileSync('package.json','utf8'))
const lock = JSON.parse(readFileSync('package-lock.json','utf8'))
assert.equal(pkg.overrides.exceljs.unzipper,'0.12.5')
assert.equal(pkg.overrides.exceljs.uuid,'11.1.1')
assert.equal(lock.packages['node_modules/unzipper'].version,'0.12.5')
assert.equal(lock.packages['node_modules/uuid'].version,'11.1.1')
assert.ok(existsSync('tests/unit/phase11-workbook.test.ts'))
assert.ok(!readFileSync('tests/unit/collections-payments.test.ts','utf8').includes('it.todo('))
console.log('Phase 11 package verified: original shell, dashboard components, CSS and six migrations unchanged; SQL, client, browser and ASCII PowerShell QA files present. Static verification only.')
