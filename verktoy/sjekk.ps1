# Ser etter en ny utgave på GitHub når programmet starter, og oppdaterer hvis brukeren vil. Startes av «Start slektstre.cmd».
# Svarer 10 når en oppdatering er forsøkt, for da kan startfilen være byttet ut og må leses på nytt. Alt som går galt her, lar programmet starte som vanlig.
param($Latest = 'https://api.github.com/repos/slektstre/slektstre/commits/main', $Zip = 'https://github.com/slektstre/slektstre/archive/{0}.zip')
try {
  # GitHub skriver utgaven inn i filen når programmet lastes ned (export-subst i .gitattributes). I en mappe som styres av git, står den ikke der.
  $mine = (Get-Content -LiteralPath (Join-Path $PSScriptRoot 'utgave.txt') -Raw).Trim()
  if ($mine -notmatch '^[0-9a-f]{40}$') { exit 0 }
  $new = "$(& "$env:SystemRoot\System32\curl.exe" -s -f -L -m 5 -H 'Accept: application/vnd.github.sha' $Latest)".Trim()
  if ($new -notmatch '^[0-9a-f]{40}$' -or $new -eq $mine) { exit 0 }
} catch { exit 0 }

Write-Host ''
Write-Host 'Det har kommet en ny utgave av programmet. Trærne og bildene dine blir liggende.' -ForegroundColor Green
Write-Host 'Vil du oppdatere nå? Trykk J for ja eller N for nei. Uten svar oppdateres det om 30 sekunder.'
& "$env:SystemRoot\System32\choice.exe" /C JN /N /T 30 /D J
if ($LASTEXITCODE -ne 1) { exit 0 }
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $PSScriptRoot 'oppdater.ps1') -Url ($Zip -f $new)
exit 10
