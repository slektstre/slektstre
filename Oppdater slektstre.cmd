@echo off
rem Henter den nyeste utgaven av programmet. Trærne og bildene røres ikke.
chcp 65001 >nul
title Oppdater slektstre
rem Alt på én linje, for denne filen blir selv byttet ut mens den kjører.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0verktoy\oppdater.ps1" & echo. & pause & exit /b
