$ErrorActionPreference = 'Stop'

$scriptRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$resizeScript = Join-Path $scriptRoot 'resize-zombie-sprites.ps1'
$sheetScript = Join-Path $scriptRoot 'build-zombie-spritesheet.ps1'

if (-not (Test-Path $resizeScript)) {
  throw "Missing resize script: $resizeScript"
}
if (-not (Test-Path $sheetScript)) {
  throw "Missing spritesheet script: $sheetScript"
}

& $resizeScript -AssetName 'zombie' -SpritesheetName 'zombie-idle-spritesheet.png'
& $sheetScript -AssetName 'zombie' -Prefix 'zombie' -State 'idle' -OutputName 'zombie-idle-spritesheet.png'

& $resizeScript -AssetName 'cop' -SpritesheetName 'cop-idle-spritesheet.png'
& $sheetScript -AssetName 'cop' -Prefix 'cop' -State 'idle' -OutputName 'cop-idle-spritesheet.png'

& $resizeScript -AssetName 'ranger' -SpritesheetName 'ranger-idle-spritesheet.png' -CropPadding 48
& $sheetScript -AssetName 'ranger' -Prefix 'ranger' -State 'idle' -OutputName 'ranger-idle-spritesheet.png'

& $resizeScript -AssetName 'civ' -SpritesheetName 'civ-idle-spritesheet.png'
& $sheetScript -AssetName 'civ' -Prefix 'civ' -State 'idle' -OutputName 'civ-idle-spritesheet.png'
& $sheetScript -AssetName 'civ' -Prefix 'civ' -State 'flee' -OutputName 'civ-flee-spritesheet.png'

Write-Host 'Updated zombie, cop, ranger, and civilian spritesheets.'
