param(
  [string]$AssetName = 'zombie',
  [string]$SpritesheetName = 'zombie-idle-spritesheet.png',
  [int]$CropPadding = 128,
  [int]$OutputSize = 256,
  [string]$OnlyName = '',
  [switch]$NoCrop
)

$ErrorActionPreference = 'Stop'

Add-Type -AssemblyName System.Drawing

$assetsDir = Join-Path $PSScriptRoot "..\\assets\\$AssetName"
$images = Get-ChildItem -Path $assetsDir -Filter '*.png' -File |
  Where-Object {
    $_.Name -notmatch '\.scaled\.png$' -and
    $_.Name -notmatch 'spritesheet\.png$' -and
    $_.Name -ne $SpritesheetName
  }

if ($OnlyName) {
  $images = $images | Where-Object { $_.Name -eq $OnlyName }
}

foreach ($image in $images) {
  $baseName = [System.IO.Path]::GetFileNameWithoutExtension($image.Name)
  $outputPath = Join-Path $assetsDir ("$baseName.scaled.png")

  $original = [System.Drawing.Image]::FromFile($image.FullName)
  try {
    if ($NoCrop) {
      $cropRect = New-Object System.Drawing.Rectangle 0, 0, $original.Width, $original.Height
    } else {
      $minSize = $CropPadding * 2
      if ($original.Width -le $minSize -or $original.Height -le $minSize) {
        throw "Image too small to crop: $($image.FullName)"
      }

      $cropRect = New-Object System.Drawing.Rectangle $CropPadding, $CropPadding, ($original.Width - ($CropPadding * 2)), ($original.Height - ($CropPadding * 2))
    }
    $cropped = New-Object System.Drawing.Bitmap $cropRect.Width, $cropRect.Height
    try {
      $cropGraphics = [System.Drawing.Graphics]::FromImage($cropped)
      try {
        $cropGraphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
        $cropGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $cropGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $cropGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
        $cropGraphics.DrawImage($original, 0, 0, $cropRect, [System.Drawing.GraphicsUnit]::Pixel)
      } finally {
        $cropGraphics.Dispose()
      }
    $resized = New-Object System.Drawing.Bitmap $OutputSize, $OutputSize
      try {
        $resizeGraphics = [System.Drawing.Graphics]::FromImage($resized)
        try {
          $resizeGraphics.CompositingQuality = [System.Drawing.Drawing2D.CompositingQuality]::HighQuality
          $resizeGraphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
          $resizeGraphics.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
          $resizeGraphics.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
          $resizeGraphics.DrawImage($cropped, 0, 0, $OutputSize, $OutputSize)
        } finally {
          $resizeGraphics.Dispose()
        }

        $resized.Save($outputPath, [System.Drawing.Imaging.ImageFormat]::Png)
      } finally {
        $resized.Dispose()
      }
    } finally {
      $cropped.Dispose()
    }
  } finally {
    $original.Dispose()
  }
}

Write-Host "Wrote scaled sprites to $assetsDir"
