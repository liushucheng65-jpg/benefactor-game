@echo off
setlocal
cd /d "%~dp0"
where.exe node.exe >nul 2>&1
if errorlevel 1 (
  echo Please install Node.js 22 or later.
  pause
  exit /b 1
)
if "%~1"=="--check" (
  node.exe --check online\server.cjs && node.exe tests\rooms.cjs
  if errorlevel 1 exit /b 1
  exit /b 0
)
set "HOST=127.0.0.1"
set "PORT=3217"
echo Open http://127.0.0.1:3217/ in your browser.
echo If the server is already running, use the same address.
echo Close this window to stop a server started here.
node.exe online\server.cjs
if errorlevel 1 pause
