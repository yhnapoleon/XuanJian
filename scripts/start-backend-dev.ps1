$ErrorActionPreference = "Stop"

$repoRoot = Split-Path -Parent $PSScriptRoot
$backendDir = Join-Path $repoRoot "backend"
$python = Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\python\pythonw.exe"

if (-not (Test-Path -LiteralPath $python)) {
  $python = Join-Path $env:USERPROFILE ".cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
}
$logPath = Join-Path $backendDir "backend-dev-source.log"

if (-not (Test-Path -LiteralPath $python)) {
  throw "Python runtime not found: $python"
}

Set-Location -LiteralPath $backendDir
& $python -u launcher.py *>> $logPath
