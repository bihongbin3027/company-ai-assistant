# Windows 启动脚本: 同时拉起 MCP Server + NestJS 网关 (Tauri 需 Rust, 单独启动)
# 用法: powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1
$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
Write-Host "[dev] 工作区: $root" -ForegroundColor Cyan

# 1) MCP Server (后台)
Write-Host "[dev] 启动 MCP Server..." -ForegroundColor Blue
Start-Process -FilePath "npm.cmd" -ArgumentList "run","dev" `
  -WorkingDirectory "$root\mcp-server" `
  -RedirectStandardOutput "$root\.run\mcp.out.log" `
  -RedirectStandardError "$root\.run\mcp.err.log" `
  -WindowStyle Hidden
Start-Sleep -Seconds 2

# 2) NestJS Gateway (后台)
Write-Host "[dev] 启动 NestJS Gateway..." -ForegroundColor Green
Start-Process -FilePath "npm.cmd" -ArgumentList "run","start:dev" `
  -WorkingDirectory "$root\nestjs-gateway" `
  -RedirectStandardOutput "$root\.run\gateway.out.log" `
  -RedirectStandardError "$root\.run\gateway.err.log" `
  -WindowStyle Hidden
Start-Sleep -Seconds 3

# 3) 等 NestJS 起来
$portOpen = $false
for ($i = 0; $i -lt 20; $i++) {
  if (Test-NetConnection -ComputerName localhost -Port 3000 -InformationLevel Quiet -WarningAction SilentlyContinue) {
    $portOpen = $true; break
  }
  Start-Sleep -Seconds 1
}

if ($portOpen) {
  Write-Host "[dev] NestJS Gateway 已就绪: http://localhost:3000" -ForegroundColor Green
  Write-Host "[dev] Tauri 启动: cd tauri-desktop-app && npm run tauri:dev (需 Rust)" -ForegroundColor Magenta
} else {
  Write-Host "[dev] NestJS 启动超时, 请查 $root\.run\gateway.err.log" -ForegroundColor Red
  exit 1
}
