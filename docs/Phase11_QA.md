# Phase 11 - System testing, security and quality assurance

This update is for the Phase 10 source tree and its existing local Supabase database.
It preserves the original application shell, navigation, dashboard cards, chart components,
green and white theme and responsive styles. It does not add or change database migrations.
Do not use these test procedures with a hosted Supabase project or real borrower records.

## What's included

- Auth/session isolation: reauthorization on returning to the tab, session invalidation,
  protection against stale responses, error boundary for failed workspace rendering.
- Transaction intent/retry safeguards: preserve unresolved transaction IDs and require a
  fresh confirmation after ambiguous commits.
- Export safety: neutralize spreadsheet formulas and control characters, cancel pending
  exports when the session ends, preserve precision on large Excel values.
- Performance: lazy load live workspace and charts, indexed snapshot lookups.
- Dependency remediation: ExcelJS's transitive unzipper is pinned to 0.12.5 and uuid to
  11.1.1 using npm overrides. The lockfile is included and must be installed with npm ci.
  This includes a major-version transitive change to uuid; workbook read/write regression
  tests cover the exercised behavior, not every Excel feature.
- SQL, client, and read-only browser regression tests; ASCII Windows PowerShell runners.

## Installation

1. Close running Vite development server terminals with Ctrl+C. Leave Docker Desktop and
   your original local Supabase stack running. Review and commit the Phase 10 work first;
   the installer requires a clean Git working tree.
2. Open PowerShell at the Loan POS repository. Set the ZIP path using Read-Host and copy
   the full location of the downloaded ZIP, including the extension.
3. Extract into a unique temporary directory and execute the installer from there:

```powershell
cd "$env:USERPROFILE\Documents\loan-pos"
$zip = (Read-Host "Paste the full Phase 11 ZIP path").Trim('"')
$stage = Join-Path $env:TEMP ("loan-pos-phase11-install-" + [guid]::NewGuid().ToString("N"))
Expand-Archive -LiteralPath $zip -DestinationPath $stage
powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $stage "Install_Phase11.ps1") -ProjectRoot (Get-Location).Path
```

The installer checks the files and their Phase 10 baselines before copying. If a local
file differs, review the difference; do not bypass the safety check blindly. It never
overwrites .env files or database migrations.

## Run all checks

Keep Docker Desktop running and stop Vite. Provide the actual existing local Supabase
stack directory (not the repository). For the Phase 9 stack previously created in this
conversation:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Verify_Phase11.ps1 -ProjectRoot (Get-Location).Path -ExistingStackRoot "$env:TEMP\loan-pos-phase9-60a2168621f4415884ce878238c087e2"
```

If a different local stack is currently running, substitute its actual directory.
The runner installs locked dependencies, checks the source and design, runs ESLint,
Vitest, TypeScript/Vite production build, and npm audit (moderate or higher must pass).
The SQL runner verifies the six original migrations, stops only your selected stack
without removing volumes, starts a fresh disposable local database, runs all six SQL
suites, and attempts to stop the QA stack and restart your original stack even if a
test fails. No account or financial records are copied into the QA database. Local QA
services use default development credentials; run on a trusted network only.

The browser runner then installs Chromium if needed, requests your fictional local owner
email and password (use the account you already signed in with). It starts Vite on
127.0.0.1:5191 for read-only tests. It rejects hosted calls and business write RPCs, and
does not produce screenshots, video, or traces. Never enter hosted or real-account
credentials. Do not share the password, keys, .env contents, or real records in chat.

Optional alternatives (these do NOT complete full QA):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Verify_Phase11.ps1 -ProjectRoot (Get-Location).Path -FrontendOnly
```

Use -SkipBrowser with the existing stack path to run everything except browser QA.
Use -SkipInstall only if npm ci already succeeded against the included lockfile.

## Expected results and release gate

| Check | Status when packaged |
| --- | --- |
| Design and six migrations unchanged (normalized source hashes) | Verified |
| Fresh lockfile dependency install (Linux, --ignore-scripts) | Passed |
| ESLint | Passed |
| Vitest | 623 passed, 29 test files |
| TypeScript and Vite build | Passed; remaining bundle size warning |
| npm audit | 0 vulnerabilities reported by the registry at verification time |
| Database pgTAP, six suites | 272 assertions expected (221 prior + 51 new); not run in packaging environment |
| Playwright local browser | 3 tests discovered; not run in packaging environment |
| Windows PowerShell scripts | ASCII and source-reviewed; not executed in packaging environment |

The previous five frontend TODOs referred to persistent database behavior. They have
been moved to executable SQL regression coverage rather than marked as mock passes.
The original SQL tests remain and a new 51-assertion suite exercises RLS, grants and
invoker views, owner access, penalty-only receipts, future advances, idempotency,
advance recognition and ledger consistency. The browser suite checks authentication,
eight original routes, refresh, review dialog gating, sign-out, and smaller layouts.
It deliberately does not submit financial transactions in your existing local stack.

A zero-vulnerability audit is not a guarantee of security. Some larger optional export
and demo chunks still trigger a Vite warning. Live database and real browser tests are
release prerequisites, along with further manual review of workflows and hosted security
configuration before production. Do not deploy to production just because frontend
checks pass. Database data and owner credentials must remain private. No migration is
needed for Phase 11; the original local owner stays configured.

## Commit only after verification

Review git status and git diff, then stage the Phase 11 files:

```powershell
git add .gitignore package.json package-lock.json tsconfig.node.json tsconfig.test.json playwright.phase11.config.ts src tests scripts docs supabase/tests
git diff --cached --stat
git commit -m "test: complete Phase 11 system testing and security hardening"
git status
```

Push after reviewing and confirming that no credentials or database records are staged.
