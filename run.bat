@echo off
setlocal

REM Ensure UTF-8 output (important when project path contains Cyrillic)
chcp 65001 >nul

REM Always run from project root (folder where this .bat lives)
pushd "%~dp0" || (
  echo [ERROR] Failed to switch to project directory: "%~dp0"
  exit /b 1
)

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found in PATH. Install Node.js (LTS) and reopen terminal.
  popd
  exit /b 1
)

REM Use npm.cmd explicitly to avoid any shell resolution issues
where npm.cmd >nul 2>nul
if errorlevel 1 (
  echo [ERROR] npm not found in PATH. Reinstall Node.js (it includes npm).
  popd
  exit /b 1
)

echo [INFO] Using:
node -v
npm.cmd -v

if not exist "node_modules\" (
  echo [INFO] node_modules not found. Installing dependencies...
  if exist "package-lock.json" (
    call npm.cmd ci
  ) else (
    call npm.cmd install
  )
  if errorlevel 1 (
    echo [ERROR] Dependency install failed.
    popd
    exit /b 1
  )
)

if /I "%~1"=="seed" (
  echo [INFO] Running seed...
  call npm.cmd run seed
  if errorlevel 1 (
    echo [ERROR] Seed failed.
    popd
    exit /b 1
  )
)

if /I "%~1"=="seed:demo" (
  echo [INFO] Running demo seed...
  call npm.cmd run seed:demo
  if errorlevel 1 (
    echo [ERROR] Demo seed failed.
    popd
    exit /b 1
  )
)

echo [INFO] Starting dev server...
echo [INFO] Open http://localhost:3000
call npm.cmd run dev
set "EXITCODE=%ERRORLEVEL%"

popd
endlocal & exit /b %EXITCODE%
