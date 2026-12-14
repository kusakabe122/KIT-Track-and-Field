@echo off
setlocal
pushd "%~dp0"
chcp 65001 >nul
title KIT Track and Field Site Editor
where node >nul 2>nul
if not errorlevel 1 (
  node "_admin\server.js" %*
  goto :after
)
if exist "%ProgramFiles%\nodejs\node.exe" (
  "%ProgramFiles%\nodejs\node.exe" "_admin\server.js" %*
  goto :after
)
powershell -NoProfile -ExecutionPolicy Bypass -File "_admin\server.ps1" %*
:after
echo.
pause
