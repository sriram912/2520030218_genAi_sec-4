@echo off
setlocal
cd /d "%~dp0"

set "NO_PAUSE_FLAG="
for %%A in (%*) do (
  if /I "%%~A"=="--no-pause" set "NO_PAUSE_FLAG=-NoPause"
)

powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0stop-greencampus.ps1" %NO_PAUSE_FLAG%
set "EXIT_CODE=%ERRORLEVEL%"

if not "%EXIT_CODE%"=="0" (
  echo.
  echo [ERROR] GreenCampus shutdown encountered an issue ^(exit code %EXIT_CODE%^).
  if "%NO_PAUSE_FLAG%"=="" pause
)

exit /b %EXIT_CODE%
