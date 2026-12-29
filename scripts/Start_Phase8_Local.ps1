param(
    [string]$ProjectRoot = (Get-Location).Path
)

$ErrorActionPreference = "Stop"

$project = (Resolve-Path -LiteralPath $ProjectRoot).Path

if (-not (Test-Path -LiteralPath (Join-Path $project "package.json"))) {
    throw "Run from the Loan POS repository."
}

# ========================================
# Verify Docker Desktop
# ========================================

docker info --format "{{.ServerVersion}}"

if ($LASTEXITCODE -ne 0) {
    throw "Start Docker Desktop first."
}

# ========================================
# Check Required Supabase Ports
# ========================================

$requiredPorts = @(54321, 54322, 54323)

foreach ($port in $requiredPorts) {

    $containers = @(
        docker ps --filter "publish=$port" --format "{{.Names}}"
    )

    if ($LASTEXITCODE -ne 0) {
        throw "Unable to check Docker port $port."
    }

    if ($containers.Count -gt 0) {
        throw "Port $port is already occupied by: $($containers -join ', '). Stop the previous local Supabase project before continuing."
    }
}

# ========================================
# Verify Database Migrations
# ========================================

$migrations = @(
    Get-ChildItem `
        -LiteralPath (Join-Path $project "supabase/migrations") `
        -File `
        -Filter "20261229000*_loan_pos_*.sql"
)

if ($migrations.Count -ne 5) {
    throw "Expected Phase 7 and Phase 8 migrations (5 files)."
}

# ========================================
# Verify Database Test Files
# ========================================

$tests = @(
    "01_schema_security.test.sql",
    "02_operations.test.sql",
    "03_administration.test.sql",
    "04_backend_integration.test.sql"
)

foreach ($test in $tests) {

    $testPath = Join-Path $project "supabase/tests/$test"

    if (-not (Test-Path -LiteralPath $testPath)) {
        throw "Missing database test file: $test."
    }
}

# ========================================
# Create Isolated Local Test Environment
# ========================================

$dbTest = Join-Path $env:TEMP (
    "loan-pos-phase8-" +
    [guid]::NewGuid().ToString("N")
)

New-Item `
    -ItemType Directory `
    -Path $dbTest |
    Out-Null

Set-Location -LiteralPath $dbTest

Write-Host ""
Write-Host "Initializing local Supabase environment..." `
    -ForegroundColor Cyan

npx.cmd supabase@3.8.0 init

if ($LASTEXITCODE -ne 0) {
    throw "Supabase initialization failed."
}

# ========================================
# Copy Migrations and Tests
# ========================================

New-Item `
    -ItemType Directory `
    -Force `
    -Path "supabase/migrations", "supabase/tests" |
    Out-Null

$migrations |
    Copy-Item -Destination "supabase/migrations"

foreach ($test in $tests) {

    Copy-Item `
        -LiteralPath (Join-Path $project "supabase/tests/$test") `
        -Destination "supabase/tests"
}

Write-Host ""
Write-Host "Local temporary test directory:" `
    -ForegroundColor Green

Write-Host $dbTest

Write-Host ""
Write-Host "Database migrations and test files copied successfully." `
    -ForegroundColor Green

# ========================================
# Start Supabase Using Default Network
# ========================================

Write-Host ""
Write-Host "Starting local Supabase using its default Docker network..." `
    -ForegroundColor Cyan

npx.cmd supabase@3.8.0 start

if ($LASTEXITCODE -ne 0) {
    throw "Local database startup failed. Inspect the first SQL or Docker error."
}

# ========================================
# Execute PostgreSQL Tests
# ========================================

Write-Host ""
Write-Host "Running PostgreSQL database tests..." `
    -ForegroundColor Cyan

npx.cmd supabase@3.8.0 test db

if ($LASTEXITCODE -ne 0) {
    throw "Database tests failed. Keep the test directory and review the errors."
}

# ========================================
# Completion Summary
# ========================================

Write-Host ""
Write-Host "========================================" `
    -ForegroundColor Green

Write-Host "PHASE 8 DATABASE VERIFICATION COMPLETE" `
    -ForegroundColor Green

Write-Host "========================================" `
    -ForegroundColor Green

Write-Host ""
Write-Host "Local test suites finished successfully."

Write-Host ""
Write-Host "Test directory (save for restart or stop):"
Write-Host $dbTest

Write-Host ""
Write-Host "Local Supabase Studio:"
Write-Host "http://127.0.0.1:54323"

Write-Host ""
Write-Host "To stop the local environment later:"
Write-Host "1. Change to the temporary test directory."
Write-Host "2. Run npx.cmd supabase@3.8.0 stop"

Write-Host ""
Write-Host "Use fictional records only." `
    -ForegroundColor Yellow

Write-Host "No hosted Supabase database was modified." `
    -ForegroundColor Yellow