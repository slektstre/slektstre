# Gjør klart alt programmet trenger: Node.js og bibliotekene. Startes av «Installer slektstre.cmd».
# Node legges i brukerens egen mappe, så det trengs ingen administrator, og en Node som finnes fra før, røres ikke.
. (Join-Path $PSScriptRoot 'felles.ps1')

$major = 26                    # Hovedversjonen som lastes ned
$needs = [version]'22.18.0'    # Den eldste som virker, den samme som i package.json og «Start slektstre.cmd»
$base = Join-Path $env:LOCALAPPDATA 'Slektstre'
$own = Join-Path $base 'node'  # «Start slektstre.cmd» leter her

function Test-Node($exe) {
  if (-not $exe -or -not (Test-Path -LiteralPath $exe)) { return $false }
  try { return [version](& $exe -p 'process.versions.node') -ge $needs } catch { return $false }
}

function Install-Node {
  $arch = if ($env:PROCESSOR_ARCHITECTURE -eq 'ARM64' -or $env:PROCESSOR_ARCHITEW6432 -eq 'ARM64') { 'arm64' } else { 'x64' }
  $site = "https://nodejs.org/dist/latest-v$major.x"
  $tmp = Join-Path $base 'nedlasting'
  if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp -Recurse -Force }
  New-Item -ItemType Directory -Force $tmp | Out-Null
  try {
    $list = Join-Path $tmp 'sjekksummer.txt'
    Save-File "$site/SHASUMS256.txt" $list
    $sums = Get-Content -LiteralPath $list -Raw
    if ($sums -notmatch "([0-9a-f]{64})\s+(node-v[\d.]+-win-$arch)\.zip") { throw 'Fant ikke Node.js for denne maskinen på nodejs.org.' }
    $sum = $Matches[1]; $name = $Matches[2]

    Write-Host "Laster ned $name fra nodejs.org ..."
    $zip = Join-Path $tmp 'node.zip'
    Save-File "$site/$name.zip" $zip
    if ((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne $sum) { throw 'Filen fra nodejs.org ble ikke lastet ned riktig. Prøv igjen.' }

    Write-Host 'Pakker ut ...'
    & $tar -xf $zip -C $tmp
    if ($LASTEXITCODE) { throw 'Kunne ikke pakke ut Node.js.' }
    if (Test-Path -LiteralPath $own) { Remove-Item -LiteralPath $own -Recurse -Force }
    Move-Item -LiteralPath (Join-Path $tmp $name) -Destination $own
  } finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force -ErrorAction SilentlyContinue
  }
}

try {
  Set-Location -LiteralPath $root

  if (Test-Path -LiteralPath 'node_modules') { Assert-Stopped }

  # Samme rekkefølge som i «Start slektstre.cmd»: vår egen Node først, ellers den som er installert.
  $exe = Join-Path $own 'node.exe'
  if (-not (Test-Node $exe)) {
    $found = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($found -and (Test-Node $found.Source)) { $exe = $found.Source } else { Install-Node }
    if (-not (Test-Node $exe)) { throw 'Node.js ble lastet ned, men virker ikke på denne maskinen.' }
  }
  $env:Path = (Split-Path $exe) + ';' + $env:Path
  Write-Host "Node.js $(& $exe -p 'process.versions.node') er klar."

  Write-Host 'Installerer bibliotekene ...'
  & npm.cmd ci --no-audit --no-fund --no-update-notifier
  if ($LASTEXITCODE) { throw 'Kunne ikke installere bibliotekene. Kontroller at maskinen er på nett, og prøv igjen.' }

  if ($env:SLEKT_SJEKKET) { exit 0 } # Programmet er alt på vei til å starte.
  Write-Host ''
  Write-Host 'Alt er klart. Dobbeltklikk på «Start slektstre.cmd» for å åpne programmet.' -ForegroundColor Green
} catch {
  Write-Host ''
  Write-Host $_.Exception.Message -ForegroundColor Red
  Write-Host 'Installasjonen ble ikke ferdig.'
  exit 1
}
