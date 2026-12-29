param([string]$ProjectRoot = (Get-Location).Path)
$ErrorActionPreference = "Stop"
Set-Location -LiteralPath (Resolve-Path -LiteralPath $ProjectRoot)
if (-not (Test-Path "package.json")) { throw "Select the Loan POS project." }
$key = (Read-Host "Paste LOCAL Publishable or legacy anon key (NOT service_role/secret)").Trim()
if ($key -notmatch '^sb_publishable_[A-Za-z0-9_-]+$') {
 try {
  $parts = $key.Split('.')
  if ($parts.Count -ne 3) { throw "Not a JWT." }
  $base64 = $parts[1].Replace('-','+').Replace('_','/')
  while ($base64.Length % 4 -ne 0) { $base64 += '=' }
  $claims = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($base64)) | ConvertFrom-Json
  if ($claims.role -ne 'anon') { throw "Not an anon key." }
 } catch { throw "A local publishable or legacy anon key is required. Never use service-role or secret keys." }
}
$file = ".env.local-db.local"
if (Test-Path -LiteralPath $file) { throw "$file already exists; review it instead of overwriting it." }
git check-ignore -q -- $file
if ($LASTEXITCODE -ne 0) {
 Add-Content -LiteralPath ".git/info/exclude" -Value "`n/.env.local-db.local"
}
git check-ignore -q -- $file
if ($LASTEXITCODE -ne 0) { throw "Local environment file must be ignored by Git." }
@("VITE_LOAN_POS_LOCAL_URL=http://127.0.0.1:54321","VITE_LOAN_POS_LOCAL_KEY=$key") | Set-Content -LiteralPath $file -Encoding ASCII
Write-Host "Local configuration saved; existing hosted .env files unchanged." -ForegroundColor Green
Write-Host "Start with: npm.cmd run dev -- --mode local-db --host 127.0.0.1"
