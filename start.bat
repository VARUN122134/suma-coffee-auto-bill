@echo off
title Auto Bill - Suma Coffee
cd /d "%~dp0"

if not exist node_modules (
  echo Installing dependencies (first run)...
  call npm install
)

if not exist dist (
  echo Building app (first run)...
  call npm run build
)

echo.
echo Starting Auto Bill server on http://localhost:5174
echo Close this window to stop the app.
echo.

start "" cmd /c "timeout /t 2 >nul & start http://localhost:5174"
node server.js
pause
