@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo ============================================
echo   LifeFlow - start dev server
echo ============================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Install Node.js first.
  echo         https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/2] node_modules not found, running npm install ...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Check your network.
    pause
    exit /b 1
  )
)

echo [2/2] starting Vite on http://127.0.0.1:5173/
echo       Keep THIS window open while using the site.
echo       Press Ctrl+C to stop.
echo.

rem wait 5s for Vite, then open default browser
rem use explorer.exe to avoid nested-quote parsing problems in cmd
start "" /min cmd /c "timeout /t 5 /nobreak >nul & explorer.exe http://127.0.0.1:5173/"

call npm run dev

echo.
echo Server stopped.
pause
