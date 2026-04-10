@echo off
setlocal enabledelayedexpansion

cd /d "%~dp0"

echo.
echo   INTEL HUB - Systematic Intelligence Gathering Toolset
echo   =======================================================
echo.

:: ── Load .env if present ──
if exist ".env" (
  for /f "usebackq tokens=1,* delims==" %%a in (".env") do (
    if not "%%a"=="" if not "%%a:~0,1%"=="#" set "%%a=%%b"
  )
)

:: ── Port ──
if not defined WEB_PORT set WEB_PORT=47391

echo [CHECK] Verifying Node.js...
where node >nul 2>&1
if errorlevel 1 (
  echo [ERROR] Node.js not found. Install from https://nodejs.org
  pause
  exit /b 1
)
for /f "tokens=*" %%v in ('node --version') do echo   [OK] Node.js %%v

:: ── Kill stale process on port ──
echo [CLEANUP] Checking port %WEB_PORT%...
for /f "tokens=5" %%p in ('netstat -ano ^| findstr ":%WEB_PORT% "') do (
  taskkill /F /PID %%p >nul 2>&1
)

:: ── Install deps if needed ──
if not exist "node_modules" (
  echo [SETUP] Installing dependencies...
  npm install
)

echo.
echo [START] Launching Intel Hub...
echo   Dashboard: http://localhost:%WEB_PORT%
echo.

npx tsx src/index.ts %*
