param([string]$ProjectRoot = (Get-Location).Path)

$ErrorActionPreference = "Stop"
$project = (Resolve-Path -LiteralPath $ProjectRoot).Path

if (-not (Test-Path -LiteralPath (Join-Path $project "package.json"))) {
    throw "Run from the Loan POS repository."
}

docker info --format "{{.ServerVersion}}"

if ($LASTEXITCODE -ne 0) {
    throw "Start Docker Desktop first."
}

$used = @(docker ps --filter "publish=54322" --format "{{.Names}}")

if ($LASTEXITCODE -ne 0) {
    throw "Docker inspection failed."
}

if ($used.Count -gt 0) {
    throw "Port 54322 already in use by $($used -join ', '). Stop the previous local project first."
}

$migrations = @(
    Get-ChildItem `
        -LiteralPath (Join-Path $project "supabase/migrations") `
        -File `
        -Filter "20261229000*_loan_pos_*.sql"
)

if ($migrations.Count -ne 6) {
    throw "Expected six migrations from Phases 7 to 9."
}

$tests = @(
    "01_schema_security.test.sql",
    "02_operations.test.sql",
    "03_administration.test.sql",
    "04_backend_integration.test.sql",
    "05_workflow_hardening.test.sql"
)

foreach ($test in $tests) {
    if (-not (Test-Path -LiteralPath (Join-Path $project "supabase/tests/$test"))) {
        throw "Missing $test."
    }
}

$dbTest = Join-Path $env:TEMP (
    "loan-pos-phase9-" + [guid]::NewGuid().ToString("N")
)

New-Item -ItemType Directory -Path $dbTest | Out-Null

Push-Location -LiteralPath $dbTest

try {
    npx.cmd --yes supabase@3.8.0 init

    if ($LASTEXITCODE -ne 0) {
        throw "Supabase initialization failed."
    }

    New-Item -ItemType Directory -Force -Path `
        "supabase/migrations", `
        "supabase/tests" | Out-Null

    $migrations | Copy-Item -Destination "supabase/migrations"

    foreach ($test in $tests) {
        Copy-Item `
            -LiteralPath (Join-Path $project "supabase/tests/$test") `
            -Destination "supabase/tests"
    }

    Write-Host "Local temporary test directory: $dbTest" -ForegroundColor Green
    Write-Host "Use a trusted private network and fictional data only."

    npx.cmd --yes supabase@3.8.0 start

    if ($LASTEXITCODE -ne 0) {
        throw "Local startup failed. Keep the test directory and send the first SQL or Docker error."
    }

    npx.cmd --yes supabase@3.8.0 test db

    if ($LASTEXITCODE -ne 0) {
        throw "Database suites failed. Keep the test directory and send the errors."
    }

    Write-Host "Local database suites passed." -ForegroundColor Green
    Write-Host "Studio: http://127.0.0.1:54323"
    Write-Host "Save this path for later stop or restart: $dbTest"
    Write-Host "Provision a fictional local owner in this new stack."
    Write-Host "Phase 8 data are not copied."
}
finally {
    Pop-Location
}