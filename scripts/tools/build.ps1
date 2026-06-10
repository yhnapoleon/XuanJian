# XuanJian Build Pipeline
# Usage: powershell -File scripts/tools/build.ps1

$ErrorActionPreference = "Stop"
# $PSScriptRoot = scripts/tools/ → go up 2 levels to project root
$ROOT = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)

Write-Host "=== XuanJian Build Pipeline ===" -ForegroundColor Cyan

# 1. Kill any existing backend
Write-Host "[1/4] Cleaning..." -ForegroundColor Yellow
Get-Process -Name "xuanjian-backend","python" -ErrorAction SilentlyContinue | Stop-Process -Force
Start-Sleep 1

# 2. Build backend exe
Write-Host "[2/4] Building backend exe..." -ForegroundColor Yellow
Push-Location "$ROOT\backend"
Remove-Item -Recurse -Force build\* -ErrorAction SilentlyContinue
Remove-Item -Force ..\frontend\electron\xuanjian-backend.exe -ErrorAction SilentlyContinue
pyinstaller --onefile --name xuanjian-backend --distpath ../frontend/electron `
  --add-data "../knowledge_base;knowledge_base" --add-data "config.toml;." `
  --hidden-import uvicorn.logging --hidden-import uvicorn.loops.auto `
  --hidden-import uvicorn.protocols.http.auto --hidden-import uvicorn.protocols.websockets.auto `
  --hidden-import uvicorn.lifespan.on `
  --exclude-module matplotlib --exclude-module IPython --exclude-module numpy `
  --exclude-module pandas --exclude-module scipy --exclude-module PIL --exclude-module tkinter `
  --exclude-module pytest --exclude-module jinja2 --exclude-module markupsafe `
  --exclude-module nbformat --exclude-module jsonschema --exclude-module rich `
  --exclude-module prompt_toolkit --exclude-module pygments --exclude-module psutil `
  --exclude-module zmq --exclude-module jedi --exclude-module parso `
  --exclude-module traitlets --exclude-module gevent --exclude-module psycopg2 `
  launcher.py
Pop-Location

if (!(Test-Path "$ROOT\frontend\electron\xuanjian-backend.exe")) {
    throw "Backend exe build failed!"
}

# 3. Build frontend + package Electron
Write-Host "[3/4] Building frontend + packaging..." -ForegroundColor Yellow
Push-Location "$ROOT\frontend"
npx vite build 2>&1 | Out-String
$env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
npx electron-builder --win nsis --config.npmRebuild=false --config.win.signAndEditExecutable=false
Pop-Location

if (!(Test-Path "$ROOT\frontend\release\XuanJian-Setup-1.0.0.exe")) {
    throw "Electron package failed!"
}

# 4. Run E2E tests
Write-Host "[4/4] Running E2E tests..." -ForegroundColor Yellow
Start-Process -FilePath "$ROOT\frontend\release\win-unpacked\resources\xuanjian-backend.exe" -WindowStyle Hidden
Start-Sleep 3
python "$ROOT\scripts\test\e2e_test.py"
$testResult = $LASTEXITCODE
Stop-Process -Name "xuanjian-backend" -Force -ErrorAction SilentlyContinue

if ($testResult -ne 0) {
    throw "E2E tests FAILED!"
}

Write-Host "`n=== BUILD SUCCESS ===" -ForegroundColor Green
Write-Host "Installer: $ROOT\frontend\release\XuanJian-Setup-1.0.0.exe" -ForegroundColor White
