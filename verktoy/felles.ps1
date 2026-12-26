# Det installer.ps1 og oppdater.ps1 har felles.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$root = Split-Path $PSScriptRoot
$tar = "$env:SystemRoot\System32\tar.exe"

# Gir opp en nedlasting som står stille, og fortsetter der den slapp.
function Save-File($url, $file) {
  foreach ($try in 1..4) {
    & "$env:SystemRoot\System32\curl.exe" -f -L -# -C - --connect-timeout 15 --speed-limit 1000 --speed-time 15 -o $file $url
    if (-not $LASTEXITCODE) { return }
    # 33: nettstedet kan ikke fortsette midt i en fil. Da begynner vi på nytt.
    if ($LASTEXITCODE -eq 33) { Remove-Item -LiteralPath $file -Force -ErrorAction SilentlyContinue }
    if ($try -lt 4) { Write-Host 'Forbindelsen ble brutt. Prøver igjen ...'; Start-Sleep 3 }
  }
  throw 'Nedlastingen mislyktes. Kontroller at maskinen er på nett, og prøv igjen.'
}

# Filer som er i bruk, kan ikke byttes ut.
function Assert-Stopped {
  try { Invoke-WebRequest -UseBasicParsing 'http://localhost:8000/data/' -TimeoutSec 3 | Out-Null } catch { return }
  throw 'Slektstreet kjører. Lukk vinduet det kjører i, og prøv igjen.'
}
