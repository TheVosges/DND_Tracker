$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$toolsGo = Join-Path $root '.tools\go\bin'
$toolsNode = Join-Path $root '.tools\node'

if (Test-Path $toolsGo) {
    $env:Path = "$toolsGo;" + $env:Path
}
if (Test-Path $toolsNode) {
    $env:Path = "$toolsNode;" + $env:Path
}

if (-not (Get-Command go -ErrorAction SilentlyContinue)) {
    throw "Go compiler not found on PATH or in $toolsGo"
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw "Node.js not found on PATH or in $toolsNode"
}

$npmCmd = if (Get-Command npm.cmd -ErrorAction SilentlyContinue) { 'npm.cmd' } else { 'npm' }

Write-Host '=== 1/4 Installing & Building Frontend (React + Vite + Tailwind) ===' -ForegroundColor Cyan
Push-Location (Join-Path $root 'frontend')
try {
    if (-not (Test-Path 'node_modules')) {
        & $npmCmd install
        if ($LASTEXITCODE -ne 0) { throw "npm install failed with exit code $LASTEXITCODE" }
    }
    & $npmCmd run build
    if ($LASTEXITCODE -ne 0) { throw "npm run build failed with exit code $LASTEXITCODE" }
}
finally {
    Pop-Location
}

Write-Host '=== 2/4 Downloading Go Modules & Running Unit Tests ===' -ForegroundColor Cyan
Push-Location (Join-Path $root 'server')
try {
    & go mod tidy
    if ($LASTEXITCODE -ne 0) { throw "go mod tidy failed with exit code $LASTEXITCODE" }

    & go test -v ./...
    if ($LASTEXITCODE -ne 0) { throw "go test failed with exit code $LASTEXITCODE" }

    Write-Host '=== 3/4 Compiling Portable Windows Executable ===' -ForegroundColor Cyan
    $distDir = Join-Path $root 'dist'
    New-Item -ItemType Directory -Force -Path $distDir | Out-Null
    $outExe = Join-Path $distDir 'dnd-tracker.exe'

    $env:CGO_ENABLED = '0'
    $env:GOOS = 'windows'
    $env:GOARCH = 'amd64'
    & go build -ldflags '-s -w' -o $outExe .
    if ($LASTEXITCODE -ne 0) { throw "go build failed with exit code $LASTEXITCODE" }
}
finally {
    Pop-Location
}

Write-Host '=== 4/4 Build Complete ===' -ForegroundColor Green
$fileInfo = Get-Item $outExe
$sizeMB = [math]::Round($fileInfo.Length / 1MB, 2)
Write-Host "Executable: $($fileInfo.FullName) ($sizeMB MB)" -ForegroundColor Green
