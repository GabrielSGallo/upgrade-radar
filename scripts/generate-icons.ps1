# Generates the extension icons (public/icon/*.png): a gold radar on a dark tile.
# Windows only (System.Drawing). Run: powershell -File scripts/generate-icons.ps1
Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot '..\public\icon'
New-Item -ItemType Directory -Force $outDir | Out-Null

$gold = [System.Drawing.Color]::FromArgb(255, 242, 191, 89)
$dark = [System.Drawing.Color]::FromArgb(255, 16, 20, 31)
$green = [System.Drawing.Color]::FromArgb(255, 95, 211, 141)

foreach ($size in 16, 32, 48, 128) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)

  # Rounded dark tile.
  $r = [single]($size * 0.22)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $s = [single]($size - 1)
  $path.AddArc(0, 0, $r * 2, $r * 2, 180, 90)
  $path.AddArc($s - $r * 2, 0, $r * 2, $r * 2, 270, 90)
  $path.AddArc($s - $r * 2, $s - $r * 2, $r * 2, $r * 2, 0, 90)
  $path.AddArc(0, $s - $r * 2, $r * 2, $r * 2, 90, 90)
  $path.CloseFigure()
  $g.FillPath((New-Object System.Drawing.SolidBrush $dark), $path)

  # Radar rings.
  $c = $size / 2
  $pen = New-Object System.Drawing.Pen $gold, ([Math]::Max(1, $size / 16))
  foreach ($f in 0.36, 0.22) {
    $rad = $size * $f
    $g.DrawEllipse($pen, [single]($c - $rad), [single]($c - $rad), [single]($rad * 2), [single]($rad * 2))
  }

  # Sweep line and the "best upgrade" blip.
  $g.DrawLine($pen, [single]$c, [single]$c, [single]($c + $size * 0.27), [single]($c - $size * 0.24))
  $blip = $size * 0.09
  $g.FillEllipse((New-Object System.Drawing.SolidBrush $green), [single]($c + $size * 0.2 - $blip), [single]($c - $size * 0.2 - $blip), [single]($blip * 2), [single]($blip * 2))
  $g.FillEllipse((New-Object System.Drawing.SolidBrush $gold), [single]($c - $size * 0.05), [single]($c - $size * 0.05), [single]($size * 0.1), [single]($size * 0.1))

  $bmp.Save((Join-Path $outDir "$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose()
  $bmp.Dispose()
}
Write-Output "Icons written to $outDir"
