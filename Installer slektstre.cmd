@echo off
rem Laster ned Node.js og bibliotekene programmet trenger. Kjøres én gang på en ny maskin.
chcp 65001 >nul
title Installer slektstre

if not exist "%~dp0verktoy\installer.ps1" (
  echo Finner ikke resten av programmet. Er dette en zip-fil, må du pakke ut hele mappen først.
  pause
  exit /b 1
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0verktoy\installer.ps1"
set feil=%errorlevel%
echo.
pause
exit /b %feil%
