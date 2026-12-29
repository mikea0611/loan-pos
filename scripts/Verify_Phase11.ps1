param(
    [string]$ProjectRoot = (Get-Location).Path,
    [string]$ExistingStackRoot = "",
    [switch]$FrontendOnly,
    [switch]$SkipInstall,
    [switch]$SkipBrowser
)

$ErrorActionPreference = "Stop"
$project = (Resolve-Path -LiteralPath $ProjectRoot).Path
if (-not $FrontendOnly -and -not $SkipBrowser -and -not $ExistingStackRoot) {
    throw "Provide the existing running local stack path for safe restoration and browser testing, or use -FrontendOnly / -SkipBrowser."
}
Push-Location -LiteralPath $project
try {
    if (-not $SkipInstall) {
        npm.cmd ci
        if ($LASTEXITCODE -ne 0) { throw "Locked dependency installation failed." }
    }
    node scripts/verify-phase11-package.mjs
    if ($LASTEXITCODE -ne 0) { throw "Static package checks failed." }
    npm.cmd run lint
    if ($LASTEXITCODE -ne 0) { throw "Lint failed." }
    npm.cmd run test -- --run
    if ($LASTEXITCODE -ne 0) { throw "Vitest failed." }
    npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw "TypeScript/production build failed." }
    npm.cmd audit --audit-level=moderate
    if ($LASTEXITCODE -ne 0) { throw "Dependency audit failed or found a moderate-or-higher advisory. Review the audit before continuing." }
    Write-Host "Frontend verification passed." -ForegroundColor Green
    if ($FrontendOnly) {
        Write-Warning "Database and browser suites NOT run."
        return
    }
    & (Join-Path $project "scripts/Test_Phase11_Database.ps1") -ProjectRoot $project -ExistingStackRoot $ExistingStackRoot
    if ($SkipBrowser) {
        Write-Warning "Browser QA NOT run."
    } else {
        & (Join-Path $project "scripts/Test_Phase11_Browser.ps1") -ProjectRoot $project
    }
    Write-Host "Requested Phase 11 checks completed. Production deployment is not authorized by this result."
} finally { Pop-Location }
