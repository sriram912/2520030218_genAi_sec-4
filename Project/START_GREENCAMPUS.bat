@echo off
setlocal
cd /d "%~dp0"

set "NO_PAUSE_FLAG="
set "NO_BROWSER_FLAG="
for %%A in (%*) do (
  if /I "%%~A"=="--no-pause" set "NO_PAUSE_FLAG=-NoPause"
  if /I "%%~A"=="--no-browser" set "NO_BROWSER_FLAG=-NoBrowser"
)

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0start-greencampus.ps1" %NO_PAUSE_FLAG% %NO_BROWSER_FLAG%
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] GreenCampus startup encountered an issue ^(exit code %EXIT_CODE%^).
  echo Check logs under "%~dp0.runtime" for details.
  if "%NO_PAUSE_FLAG%"=="" pause
)

exit /b %EXIT_CODE%
