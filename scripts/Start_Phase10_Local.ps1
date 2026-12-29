param(
    [string]$ProjectRoot = (Get-Location).Path,
    [string]$ExistingStackRoot = ""
)

$ErrorActionPreference = "Stop"
$project = (Resolve-Path -LiteralPath $ProjectRoot).Path
if (-not (Test-Path -LiteralPath (Join-Path $project "package.json"))) {
    throw "Run this script from the Loan POS repository."
}

docker info --format "{{.ServerVersion}}"
if ($LASTEXITCODE -ne 0) { throw "Start Docker Desktop first." }

$migrations = @(Get-ChildItem -LiteralPath (Join-Path $project "supabase/migrations") -File -Filter "20261229000*_loan_pos_*.sql")
if ($migrations.Count -ne 6) { throw "Expected six migrations from Phases 7 to 9. Phase 10 does not modify the schema." }
$tests = @(
    "01_schema_security.test.sql",
    "02_operations.test.sql",
    "03_administration.test.sql",
    "04_backend_integration.test.sql",
    "05_workflow_hardening.test.sql"
)
foreach ($test in $tests) {
    if (-not (Test-Path -LiteralPath (Join-Path $project "supabase/tests/$test"))) { throw "Missing $test." }
}

if ($ExistingStackRoot) {
    $dbTest = (Resolve-Path -LiteralPath $ExistingStackRoot).Path
    if ($dbTest -eq $project) { throw "Select the isolated Phase 9 local stack directory, not the main repository." }
    $existingConfig = (Test-Path -LiteralPath (Join-Path $dbTest "supabase/config.jsonc")) -or (Test-Path -LiteralPath (Join-Path $dbTest "supabase/config.toml"))
    if (-not $existingConfig) { throw "Supabase local configuration not found in the selected directory." }
    foreach ($migration in $migrations) {
        $existing = Join-Path $dbTest ("supabase/migrations/" + $migration.Name)
        if (-not (Test-Path -LiteralPath $existing)) { throw "Missing local migration: $($migration.Name)" }
        if ((Get-FileHash -LiteralPath $existing).Hash -ne (Get-FileHash -LiteralPath $migration.FullName).Hash) {
            throw "Local migration differs from repository: $($migration.Name). Do not reset the database."
        }
    }
    $existingMigrations = @(Get-ChildItem -LiteralPath (Join-Path $dbTest "supabase/migrations") -File -Filter "*.sql")
    if ($existingMigrations.Count -ne 6) { throw "Unexpected additional local migrations. Review manually." }
    foreach ($test in $tests) {
        if (-not (Test-Path -LiteralPath (Join-Path $dbTest "supabase/tests/$test"))) { throw "Missing local test: $test." }
    }
    Write-Host "Using existing isolated stack; data will not be reset." -ForegroundColor Green
} else {
    $used = @(docker ps --format "{{.Names}} {{.Ports}}" | Where-Object { $_ -match ':(54321|54322|54323)->' })
    if ($LASTEXITCODE -ne 0) { throw "Docker inspection failed." }
    if ($used.Count -gt 0) {
        throw "The standard local ports are occupied. Reuse the Phase 9 stack with -ExistingStackRoot, or stop that exact stack first."
    }
    $dbTest = Join-Path $env:TEMP ("loan-pos-phase10-" + [guid]::NewGuid().ToString("N"))
    New-Item -ItemType Directory -Path $dbTest | Out-Null
    Push-Location -LiteralPath $dbTest
    try {
        npx.cmd --yes supabase@3.8.0 init
        if ($LASTEXITCODE -ne 0) { throw "Local Supabase initialization failed." }
        New-Item -ItemType Directory -Force -Path "supabase/migrations", "supabase/tests" | Out-Null
        $migrations | Copy-Item -Destination "supabase/migrations"
        foreach ($test in $tests) {
            Copy-Item -LiteralPath (Join-Path $project "supabase/tests/$test") -Destination "supabase/tests"
        }
    } finally { Pop-Location }
}

Write-Host "Local test directory: $dbTest" -ForegroundColor Green
Write-Host "Use a trusted private network and fictional data only."
Push-Location -LiteralPath $dbTest
try {
    npx.cmd --yes supabase@3.8.0 start
    if ($LASTEXITCODE -ne 0) { throw "Local startup failed. Keep that directory and inspect the first Docker or SQL error. Do not reset any database." }
    npx.cmd --yes supabase@3.8.0 test db
    if ($LASTEXITCODE -ne 0) { throw "SQL suites failed. Do not proceed with financial testing." }
    Write-Host "Local database suites passed." -ForegroundColor Green
    Write-Host "Studio: http://127.0.0.1:54323"
    Write-Host "Save this stack path for later stop or restart: $dbTest"
    if (-not $ExistingStackRoot) { Write-Host "New isolated stack: provision a fictional local owner. Previous database records were not copied." }
    Write-Host "Return to the repo and start Vite in local-db mode."
} finally {
    Pop-Location
}
