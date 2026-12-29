param(
    [string]$ProjectRoot = (Get-Location).Path,
    [string]$ExistingStackRoot = ""
)

$ErrorActionPreference = "Stop"
$project = (Resolve-Path -LiteralPath $ProjectRoot).Path
if (-not (Test-Path -LiteralPath (Join-Path $project "package.json"))) {
    throw "Select the Loan POS repository."
}
docker info --format "{{.ServerVersion}}"
if ($LASTEXITCODE -ne 0) { throw "Start Docker Desktop first." }

$migrations = @(Get-ChildItem -LiteralPath (Join-Path $project "supabase/migrations") -File -Filter "*.sql" | Sort-Object Name)
$expectedMigrations = @(
    "20261229000100_loan_pos_schema.sql",
    "20261229000200_loan_pos_operations.sql",
    "20261229000300_loan_pos_read_models.sql",
    "20261229000400_loan_pos_administration.sql",
    "20261229000500_loan_pos_integration.sql",
    "20261229000600_loan_pos_workflow_hardening.sql"
)
$testNames = @(
    "01_schema_security.test.sql",
    "02_operations.test.sql",
    "03_administration.test.sql",
    "04_backend_integration.test.sql",
    "05_workflow_hardening.test.sql",
    "06_system_qa.test.sql"
)
if (@(Compare-Object $expectedMigrations @($migrations.Name)).Count -ne 0) { throw "Expected the exact six Phase 7 to 9 migrations." }
foreach ($test in $testNames) {
    if (-not (Test-Path -LiteralPath (Join-Path $project "supabase/tests/$test"))) { throw "Missing SQL suite: $test" }
}

$restore = $false
$qaStarted = $false
$qaPath = $null
$original = $null
$failure = $null
try {
    if ($ExistingStackRoot) {
        $original = (Resolve-Path -LiteralPath $ExistingStackRoot).Path
        if ($original -eq $project) { throw "Select the existing isolated local stack directory, not the repository." }
        if (-not ((Test-Path -LiteralPath (Join-Path $original "supabase/config.jsonc")) -or (Test-Path -LiteralPath (Join-Path $original "supabase/config.toml")))) {
            throw "The selected local stack has no Supabase configuration."
        }
        foreach ($migration in $migrations) {
            $oldFile = Join-Path $original ("supabase/migrations/" + $migration.Name)
            if (-not (Test-Path -LiteralPath $oldFile)) { throw "The selected stack does not contain $($migration.Name)." }
            if ([IO.File]::ReadAllText($oldFile).Replace("`r`n", "`n") -cne [IO.File]::ReadAllText($migration.FullName).Replace("`r`n", "`n")) {
                throw "The selected stack has a different migration: $($migration.Name). Do not reset."
            }
        }
        Push-Location -LiteralPath $original
        try {
            # Status is local only; suppress connection credentials.
            npx.cmd --yes supabase@3.8.0 status -o json | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "The selected existing stack is not running. Start it or run this script without ExistingStackRoot when ports are free." }
            Write-Host "Temporarily stopping the explicitly selected local stack. Existing volumes are retained."
            npx.cmd --yes supabase@3.8.0 stop
            if ($LASTEXITCODE -ne 0) { throw "Could not stop the selected stack. No QA stack started." }
            $restore = $true
        } finally { Pop-Location }
    }

    $used = @(docker ps --format "{{.Names}} {{.Ports}}" | Where-Object { $_ -match ':(54321|54322|54323|54324|54325|54327|54329)->' })
    if ($LASTEXITCODE -ne 0) { throw "Docker inspection failed." }
    if ($used.Count -gt 0) { throw "Local Supabase ports are occupied by another container. Do not stop unidentified containers: $($used -join '; ')" }

    $qaPath = Join-Path $env:TEMP ("loan-pos-qa11-" + [guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $qaPath | Out-Null
    Write-Host "Disposable QA database directory: $qaPath"
    Push-Location -LiteralPath $qaPath
    try {
        npx.cmd --yes supabase@3.8.0 init
        if ($LASTEXITCODE -ne 0) { throw "QA initialization failed." }
        New-Item -ItemType Directory -Force -Path "supabase/migrations","supabase/tests" | Out-Null
        $migrations | Copy-Item -Destination "supabase/migrations"
        foreach ($test in $testNames) {
            Copy-Item -LiteralPath (Join-Path $project "supabase/tests/$test") -Destination "supabase/tests"
        }
        $qaStarted = $true
        Write-Host "Starting fresh local QA database (no owner or business records copied)..."
        npx.cmd --yes supabase@3.8.0 start | Out-Null
        if ($LASTEXITCODE -ne 0) { throw "QA startup failed. Inspect the first Docker or migration error." }
        npx.cmd --yes supabase@3.8.0 test db
        if ($LASTEXITCODE -ne 0) { throw "SQL regression tests failed. Do not proceed to production." }
        Write-Host "All six SQL suites passed." -ForegroundColor Green
    } finally { Pop-Location }
} catch {
    $failure = $_
} finally {
    $portsFree = $true
    if ($qaStarted -and $qaPath) {
        Push-Location -LiteralPath $qaPath
        try {
            # Never reset, remove volumes, stop all projects or contact a hosted DB.
            npx.cmd --yes supabase@3.8.0 stop
            if ($LASTEXITCODE -ne 0) {
                $portsFree = $false
                Write-Warning "Could not stop the QA stack. Stop that exact directory manually before restoring your previous stack."
                if (-not $failure) { $failure = "QA stack shutdown failed." }
            }
        } catch {
            $portsFree = $false
            if (-not $failure) { $failure = $_ }
        } finally { Pop-Location }
    }
    if ($restore -and $portsFree) {
        Push-Location -LiteralPath $original
        try {
            Write-Host "Restarting your original local stack (existing data preserved)..."
            npx.cmd --yes supabase@3.8.0 start | Out-Null
            if ($LASTEXITCODE -ne 0) { throw "Your original stack could not restart. Start it manually from $original." }
            Write-Host "Original local stack restored: $original" -ForegroundColor Green
        } catch {
            Write-Warning "Original stack restart failed: $original"
            if (-not $failure) { $failure = $_ }
        } finally { Pop-Location }
    }
}
if ($failure) { throw $failure }
Write-Host "Phase 11 database QA finished. No migration, reset, or owner changes were applied to your original stack."
