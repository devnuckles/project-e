# Local dev in one command (Windows PowerShell, Docker running in WSL).
#   .\dev.ps1            start database + API in Docker, then storefront and
#                        admin with live reload in two new windows
#   .\dev.ps1 -RebuildApi   also rebuild the API image (after apps/api changes)
#   .\dev.ps1 -Seed         also (re)load the demo data
param([switch]$RebuildApi, [switch]$Seed)

$root = $PSScriptRoot
Set-Location $root

# The dev servers below replace the web/admin containers on the same ports.
wsl -- docker compose -f docker-compose.dev.yml stop web admin | Out-Null

if ($RebuildApi) {
  wsl -- docker compose -f docker-compose.dev.yml up -d --build postgres api
} else {
  wsl -- docker compose -f docker-compose.dev.yml up -d postgres api
}

Write-Host "Waiting for the API..."
for ($i = 0; $i -lt 60; $i++) {
  try { Invoke-RestMethod http://localhost:4000/health -TimeoutSec 2 | Out-Null; break } catch { Start-Sleep -Seconds 2 }
}

if ($Seed) {
  Push-Location "$root\apps\api"; bun run seed:local; Pop-Location
}

# The apps need NEXT_PUBLIC_API_URL; create .env.local from the example once.
foreach ($app in "web", "admin") {
  $local = "$root\apps\$app\.env.local"
  if (-not (Test-Path $local)) { Copy-Item "$root\apps\$app\.env.example" $local; Write-Host "Created apps\$app\.env.local" }
}

Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\apps\web'; bun run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\apps\admin'; bun run dev"

Write-Host ""
Write-Host "Storefront: http://localhost:3000"
Write-Host "Admin:      http://localhost:3100   (owner@queensexport.local / DevOwner#2026Local)"
Write-Host "API:        http://localhost:4000"
