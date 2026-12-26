@echo off
rem Starter slektstreet og åpner det i nettleseren. Vinduet må stå åpent mens programmet er i bruk.
chcp 65001 >nul
title Slektstre
cd /d "%~dp0"

rem Kjører programmet alt, åpnes bare nettleseren.
curl.exe -s -f -m 3 -o nul http://localhost:8000/data/ && (
  start "" http://localhost:8000/
  exit /b 0
)

rem Ser etter en ny utgave. Alt på én linje, for oppdateringen bytter ut denne filen, som så leses på nytt.
if not defined SLEKT_SJEKKET set "SLEKT_SJEKKET=1" & powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0verktoy\sjekk.ps1" & if errorlevel 10 "%~f0"

rem Node fra «Installer slektstre.cmd» brukes foran en annen.
if exist "%LOCALAPPDATA%\Slektstre\node\node.exe" set "PATH=%LOCALAPPDATA%\Slektstre\node;%PATH%"
where node >nul 2>nul || (
  echo Node.js mangler. Dobbeltklikk på «Installer slektstre.cmd», og prøv igjen.
  goto feil
)
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||a===22&&b>=18?0:1)" || (
  echo Node.js er for gammel. Dobbeltklikk på «Installer slektstre.cmd», og prøv igjen.
  goto feil
)
if not exist node_modules\.package-lock.json (
  echo Installerer bibliotekene. Dette skjer bare første gang.
  call npm install || goto feil
)

echo Slektstreet starter. La dette vinduet stå åpent, og lukk det når du er ferdig.
rem Ikke gjennom npm, som ikke tåler & i navnet på mappen.
node node_modules\vite\bin\vite.js --open
if not errorlevel 1 exit /b 0

:feil
echo.
echo Programmet kjører ikke. Se meldingen over.
pause
exit /b 1
