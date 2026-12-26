# Henter den nyeste utgaven av programmet fra GitHub og bytter ut programfilene. Startes av «Oppdater slektstre.cmd».
# Trærne (data) og bildene (bilder) røres aldri. Går noe galt underveis, settes den gamle utgaven tilbake.
param($Url = 'https://github.com/slektstre/slektstre/archive/refs/heads/main.zip')
. (Join-Path $PSScriptRoot 'felles.ps1')

$keep = 'data', 'bilder', 'node_modules', 'dist', '.git'   # Byttes aldri ut, heller ikke om de skulle ligge i utgaven.
$work = Join-Path $root '.oppdatering'                     # Samme disk som programmet, så filene kan flyttes på et øyeblikk.
$old = Join-Path $work 'gammel'

# Gir nytt navn, helt eller ikke i det hele tatt. Move-Item kan flytte halve mappen når en fil i den er i bruk.
function Move-Whole($from, $to) { if (Test-Path -LiteralPath $from -PathType Container) { [IO.Directory]::Move($from, $to) } else { [IO.File]::Move($from, $to) } }

try {
  if (Test-Path -LiteralPath (Join-Path $root '.git')) { throw 'Denne mappen styres av git, og oppdateres med «git pull».' }
  Assert-Stopped
  if (Test-Path -LiteralPath $old) { throw "En tidligere oppdatering ble avbrutt. Programfilene fra før den ligger i $old. Flytt dem tilbake, slett mappen .oppdatering, og prøv igjen." }
  if (Test-Path -LiteralPath $work) { Remove-Item -LiteralPath $work -Recurse -Force }
  New-Item -ItemType Directory -Force $work | Out-Null

  Write-Host 'Henter den nyeste utgaven ...'
  $zip = Join-Path $work 'ny.zip'; $out = Join-Path $work 'ny'
  Save-File $Url $zip
  New-Item -ItemType Directory $out | Out-Null
  & $tar -xf $zip -C $out
  if ($LASTEXITCODE) { throw 'Kunne ikke pakke ut den nye utgaven. Prøv igjen.' }
  $new = @(Get-ChildItem -LiteralPath $out -Directory -Force)
  if ($new.Count -ne 1) { throw 'Det som ble hentet, er ikke slektstreet. Ingenting er endret.' }
  foreach ($f in 'package.json', 'src', 'server', 'verktoy\installer.ps1', 'Start slektstre.cmd') {
    if (-not (Test-Path -LiteralPath (Join-Path $new[0].FullName $f))) { throw 'Det som ble hentet, er ikke slektstreet. Ingenting er endret.' }
  }

  # En kopi av trærne slik de var før oppdateringen, i tilfelle den nye utgaven lagrer dem på en annen måte.
  $trees = @(Get-ChildItem -Path (Join-Path $root 'data') -Filter *.json -File -ErrorAction SilentlyContinue)
  if ($trees) {
    $copy = Join-Path $root ('data\sikkerhetskopi\oppdatering-' + (Get-Date -Format 'yyyyMMdd-HHmmss'))
    New-Item -ItemType Directory -Force $copy | Out-Null
    $trees | Copy-Item -Destination $copy
  }

  Write-Host 'Bytter ut programfilene ...'
  New-Item -ItemType Directory $old | Out-Null
  $done = @()
  try {
    foreach ($i in Get-ChildItem -LiteralPath $new[0].FullName -Force | Where-Object { $keep -notcontains $_.Name }) {
      $to = Join-Path $root $i.Name
      if (Test-Path -LiteralPath $to) { Move-Whole $to (Join-Path $old $i.Name) }
      $done += $i.Name
      Move-Whole $i.FullName $to
    }
  } catch {
    $why = $_.Exception.Message
    foreach ($n in $done) {
      $to = Join-Path $root $n; $from = Join-Path $old $n
      if (Test-Path -LiteralPath $to) { Remove-Item -LiteralPath $to -Recurse -Force }
      if (Test-Path -LiteralPath $from) { Move-Whole $from $to }
    }
    if (-not (Get-ChildItem -LiteralPath $old -Force)) { Remove-Item -LiteralPath $work -Recurse -Force }
    throw "Kunne ikke bytte ut programfilene, så den gamle utgaven er satt tilbake. Lukk andre programmer som bruker mappen, og prøv igjen. ($why)"
  }
  Remove-Item -LiteralPath $work -Recurse -Force
} catch {
  if (-not (Test-Path -LiteralPath $old)) { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
  Write-Host ''
  Write-Host $_.Exception.Message -ForegroundColor Red
  Write-Host 'Programmet ble ikke oppdatert.'
  exit 1
}

# Den nye utgaven kan trenge andre biblioteker, eller en nyere Node.
& powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'verktoy\installer.ps1')
exit $LASTEXITCODE
