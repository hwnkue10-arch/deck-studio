@echo off
cd /d "%~dp0"
where node >nul 2>nul
if not errorlevel 1 goto :run_path
if exist "%ProgramFiles%\nodejs\node.exe" goto :run_pf
echo [ERROR] Node.js v20+ is required: https://nodejs.org
pause
exit /b 1
:run_path
node ..\..\cli\deck.mjs dev --root . --open
if errorlevel 1 pause
exit /b %errorlevel%
:run_pf
"%ProgramFiles%\nodejs\node.exe" ..\..\cli\deck.mjs dev --root . --open
if errorlevel 1 pause
exit /b %errorlevel%
