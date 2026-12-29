param([string]$ProjectRoot = (Get-Location).Path)

$ErrorActionPreference = "Stop"
$project = (Resolve-Path -LiteralPath $ProjectRoot).Path
if (-not (Test-Path -LiteralPath (Join-Path $project "playwright.phase11.config.ts"))) {
    throw "Install Phase 11 first."
}
if (-not (Test-Path -LiteralPath (Join-Path $project ".env.local-db.local"))) {
    throw "Your local environment is missing. Use the existing Configure_Phase8_Local.ps1 script with the local publishable key."
}
$live = Get-NetTCPConnection -LocalPort 54321 -State Listen -ErrorAction SilentlyContinue
if (-not $live) { throw "Start your existing local Supabase stack first." }
$vite = Get-NetTCPConnection -LocalPort 5173,5191 -State Listen -ErrorAction SilentlyContinue
if ($vite) { throw "Stop existing Vite terminals with Ctrl+C before running browser QA." }
Push-Location -LiteralPath $project
$oldEmail = $env:LP_QA_OWNER_EMAIL
$oldPassword = $env:LP_QA_OWNER_PASSWORD
try {
    npx.cmd --no-install playwright install chromium
    if ($LASTEXITCODE -ne 0) { throw "Chromium installation failed." }
    # Only a local fictional owner account is allowed. Never use a hosted password.
    $email = (Read-Host "Local fictional owner email").Trim()
    if ($email -notmatch '@[^@]+\.(test|invalid|example)$') {
        throw "Use a fictional local test email ending in .test, .invalid, or .example."
    }
    $secure = Read-Host "Local owner password" -AsSecureString
    $pointer = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try { $env:LP_QA_OWNER_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($pointer) }
    finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($pointer) }
    $env:LP_QA_OWNER_EMAIL = $email
    if (-not $env:LP_QA_OWNER_PASSWORD) { throw "A local test password is required." }
    npx.cmd --no-install playwright test --config playwright.phase11.config.ts
    if ($LASTEXITCODE -ne 0) { throw "Browser QA failed. Review the failed case; no business write RPCs were permitted." }
    Write-Host "All local read-only browser tests passed." -ForegroundColor Green
} finally {
    $env:LP_QA_OWNER_EMAIL = $oldEmail
    $env:LP_QA_OWNER_PASSWORD = $oldPassword
    Pop-Location
}
