# Phase 10 - Frontend and Backend Integration

## What is in this package

This is an update for the supplied Phase 9 source repository. It contains complete
replacement files and complete new files, not partial code snippets. The existing
Git repository, dependencies, database migrations, and original demo screens are
not replaced wholesale.

The original AppLayout, Sidebar, Header, navigation, theme, responsive layout,
dashboard components, borrower summary/filter tabs, calendar and report charts
are reused. In database mode the module pages use the same visual components,
with database-specific forms, tables and state. These forms are not identical to
the old demo dialogs: server-reviewed actions replace client-only mutations.

- Dashboard: real financial summary, payment ledger and scheduled/credited chart.
- Borrowers: directory, filters, sorting, profile, add/edit/archive/restore and
  borrower statement export.
- Loans: directory, draft review, release, cancellation, installment history and
  early settlement preparation/completion/cancellation/reversal.
- Payments: regular, advance and penalty entry; oldest eligible allocation review;
  adjustment/refund and receipt issuance history.
- Collections: today, upcoming, overdue, all schedules, weekly calendar, reminders,
  penalty assessment and eligible advance recognition.
- Capital & Cash Flow: summary, ledger, recovery, cash count and discrepancy resolution.
- Reports: five original report sections, date filters and signed ledger metrics.
- Settings: persistent supported preferences, payment methods, expense categories,
  notification preferences and activity history.
- Exports: current filtered tables in CSV, Excel or PDF; receipt/settlement snapshot PDF.

Database mode remains a strictly local development mode. All writes use the existing
Phase 9 preview/commit RPCs, explicit confirmation, owner authorization, revision
checks and request identifiers. No migration is added or changed. There is no
automatic data import, demo-data fallback, hosted connection, server-side deployment,
or new dependency.

## 1. Install the ZIP

Extract the ZIP to a temporary location. From PowerShell in your project directory,
run the included Install_Phase10.ps1 with -ProjectRoot pointing at your repository.
The installer checks the archive manifest and existing file hashes before copying.
Commit your Phase 9 changes first. No .env file is overwritten.

Example (assuming the ZIP is in D:\DOWNLOADS):

```powershell
cd "$env:USERPROFILE\Documents\loan-pos"
$zip = (Read-Host "Paste the full ZIP file path").Trim('"')
$stage = Join-Path $env:TEMP ("loan-pos-phase10-install-" + [guid]::NewGuid().ToString("N"))
Expand-Archive -LiteralPath $zip -DestinationPath $stage
powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $stage "Install_Phase10.ps1") -ProjectRoot (Get-Location).Path
```

The corrected ASCII-only Start_Phase9_Local.ps1 is included, even when it is
identical to your existing corrected version. Start_Phase10_Local.ps1 can reuse
an explicitly selected Phase 9 local stack without resetting its database.
Start_Phase10_Local.ps1 also supports creating a fresh isolated test stack,
which will not copy previous data.

## 2. Frontend verification

From the repository root:

```powershell
node scripts/verify-phase10-package.mjs
npm.cmd run lint
npm.cmd run test -- --run
npm.cmd run build
```

The source archive was used to install the exact locked packages and execute
the lint, Vitest and production build commands in the build environment.
The previous five production safeguards remain TODO in the existing frontend
test suite; they are not silently converted to passing tests.

The UI tests use React Testing Library and mocked database responses (not a live
PostgreSQL instance). The existing SQL suites still need to be executed against
the actual local Docker database. The supplied Chromium executable could not
launch in the build environment, so a visual browser screenshot comparison was
not completed. A chunk-size warning from Vite is nonblocking.

## 3. Use your existing Phase 9 local database (recommended)

Open Docker Desktop. If your previous Phase 9 stack is already running, do not
create a second stack using the same ports. If you need to restart/verify it,
use the existing isolated directory you saved:

```powershell
$stack = "$env:TEMP\loan-pos-phase9-60a2168621f4415884ce878238c087e2"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Start_Phase10_Local.ps1 -ProjectRoot (Get-Location).Path -ExistingStackRoot $stack
```

If your actual saved stack path differs, replace $stack with that path. The
script verifies its six migration files. It never invokes a database reset,
remote link or push. Do not paste secret keys from the Supabase status output.
If the old stack is missing, start a fresh local test stack (no data copied):

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File scripts/Start_Phase10_Local.ps1 -ProjectRoot (Get-Location).Path
```

Use local Studio at http://127.0.0.1:54323. If you have not yet provisioned the
fictional owner in the selected stack, create an email-confirmed local Auth user
in Studio and use docs/Provision_Phase9_Local_Owner.sql. Replace ONLY the null
owner UUID placeholder with the verified local user's exact UUID, and execute
in the LOCAL Studio SQL editor. Do not provision a hosted user for this test.

Your previous ignored .env.local-db.local is retained. If it does not exist,
run scripts/Configure_Phase8_Local.ps1 from the project root and enter only the
LOCAL publishable/anon key. Never use service-role/secret keys in Vite.

```powershell
npm.cmd run dev -- --mode local-db --host 127.0.0.1
```

Open http://127.0.0.1:5173 and sign in with your fictional local owner.
The usual demo mode remains available via `npm.cmd run dev`.

## 4. Suggested minimal smoke check

- Dashboard shows the original app shell, genuine local totals and all original quick actions.
- A borrower record created through review/confirm appears in the directory and profile after refresh.
- Draft loan and payment reviews show the database result before any commit.
- Use Reports and Capital & Cash Flow to check that advances are not counted twice.
- Sign out and reload; unauthorized sessions must never see private data.

The Phase 9 SQL tests already cover guardrails for persistence and operations.
No new production release is claimed. Real data, notifications/automated delivery,
secure document uploads, Excel import, backup/restore, due-date rescheduling,
unsupported dependent reversals and partial refunds are still gated. Review
operational security and run full live smoke testing before production use.

The PDF exporter uses a standard PDF font and may substitute unsupported Unicode
characters; use Excel for full Unicode data. CSV and Excel export only explicitly
selected report columns, and the exports are local test documents, not official
receipts.
