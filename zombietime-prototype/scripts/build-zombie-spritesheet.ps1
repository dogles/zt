param(
  [string]$AssetName = 'zombie',
  [string]$Prefix = 'zombie',
  [string]$State = 'idle',
  [string]$OutputName = '',
  [int]$TileSize = 256
)

$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

$assetsDir = Join-Path $PSScriptRoot "..\\assets\\$AssetName"
$outputFile = if ($OutputName) { $OutputName } else { "$Prefix-$State-spritesheet.png" }
$outputPath = Join-Path $assetsDir $outputFile

$pattern = "^$Prefix-(\d+)-$State\.scaled\.png$"
$entries = Get-ChildItem -Path $assetsDir -Filter "$Prefix-*-$State.scaled.png" -File |
  Where-Object { $_.Name -match $pattern } |
  ForEach-Object {
    [PSCustomObject]@{
      Angle = [int]$Matches[1]
      Path = $_.FullName
    }
  } |
  Sort-Object Angle

if (-not $entries -or $entries.Count -eq 0) {
  throw "No scaled sprites found for prefix '$Prefix' in $assetsDir"
}

$sheetWidth = $TileSize * $entries.Count
$sheetHeight = $TileSize
$sheet = New-Object System.Drawing.Bitmap $sheetWidth, $sheetHeight
$graphics = [System.Drawing.Graphics]::FromImage($sheet)

try {
  $graphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::NearestNeighbor
  $graphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $graphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::None
  $graphics.Clear([System.Drawing.Color]::Transparent)

  for ($i = 0; $i -lt $entries.Count; $i += 1) {
    $entry = $entries[$i]
    $filePath = $entry.Path
    $image = [System.Drawing.Image]::FromFile($filePath)
    try {
      if ($image.Width -ne $TileSize -or $image.Height -ne $TileSize) {
        throw "Expected ${TileSize}x${TileSize}, got $($image.Width)x$($image.Height): $filePath"
      }

      $x = $i * $TileSize
      $graphics.DrawImage($image, $x, 0, $TileSize, $TileSize)
    } finally {
      $image.Dispose()
    }
  }

  $sheet.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
} finally {
  $graphics.Dispose()
  $sheet.Dispose()
}

Write-Host "Wrote spritesheet to $outputPath"
