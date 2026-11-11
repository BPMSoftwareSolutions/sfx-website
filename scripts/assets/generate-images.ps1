<#
.SYNOPSIS
  Regenerates the raster brand assets in /public from the SideFX brand mark.

.DESCRIPTION
  Uses System.Drawing (Windows PowerShell 5.1 / .NET Framework). Writes:
    public/img/og.png              1200x630 social card
    public/apple-touch-icon.png    180x180
    scripts/assets/.favicon-32.png 32x32 (wrapped into public/favicon.ico by png-to-ico.mjs)
  Then runs png-to-ico.mjs to produce public/favicon.ico.

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File scripts/assets/generate-images.ps1
#>
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing

$root = Resolve-Path (Join-Path $PSScriptRoot '..\..')
$public = Join-Path $root 'public'
New-Item -ItemType Directory -Force (Join-Path $public 'img') | Out-Null

# Brand colors come from the design tokens (designs/tokens.json): the single source for every brand color.
$tokenValues = @{}
foreach ($tok in (Get-Content (Join-Path $root 'designs\tokens.json') -Raw -Encoding UTF8 | ConvertFrom-Json).tokens) { $tokenValues[$tok.name] = $tok.value }
function Token([string]$name) {
  if (-not $tokenValues.ContainsKey($name)) { throw "Unknown design token '$name' (designs/tokens.json)" }
  return [string]$tokenValues[$name]
}

function New-Color([int]$a, [string]$hex) {
  $h = $hex.TrimStart('#')
  return [System.Drawing.Color]::FromArgb($a, [Convert]::ToInt32($h.Substring(0, 2), 16), [Convert]::ToInt32($h.Substring(2, 2), 16), [Convert]::ToInt32($h.Substring(4, 2), 16))
}

function New-Canvas([int]$w, [int]$h) {
  $bmp = New-Object System.Drawing.Bitmap($w, $h, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAlias
  return @{ Bitmap = $bmp; Graphics = $g }
}

# Brand mark in a 24-unit box: ring r=9 (stroke 1.6), core r=3.4, satellite r=1.6 at (12,3).
function Draw-Mark($g, [float]$x, [float]$y, [float]$size) {
  $s = $size / 24.0
  $ringPen = New-Object System.Drawing.Pen((New-Color 255 (Token 'accent-2')), [float](1.6 * $s))
  $g.DrawEllipse($ringPen, [float]($x + 3 * $s), [float]($y + 3 * $s), [float](18 * $s), [float](18 * $s))
  $core = New-Object System.Drawing.SolidBrush((New-Color 255 (Token 'accent-2')))
  $g.FillEllipse($core, [float]($x + 8.6 * $s), [float]($y + 8.6 * $s), [float](6.8 * $s), [float](6.8 * $s))
  $sat = New-Object System.Drawing.SolidBrush((New-Color 255 (Token 'gold')))
  $g.FillEllipse($sat, [float]($x + 10.4 * $s), [float]($y + 1.4 * $s), [float](3.2 * $s), [float](3.2 * $s))
  $ringPen.Dispose(); $core.Dispose(); $sat.Dispose()
}

function Fill-Glow($g, [float]$cx, [float]$cy, [float]$rx, [float]$ry, [int]$alpha, [string]$hex) {
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $path.AddEllipse([float]($cx - $rx), [float]($cy - $ry), [float](2 * $rx), [float](2 * $ry))
  $brush = New-Object System.Drawing.Drawing2D.PathGradientBrush($path)
  $brush.CenterColor = New-Color $alpha $hex
  $brush.SurroundColors = [System.Drawing.Color[]]@((New-Color 0 $hex))
  $g.FillPath($brush, $path)
  $brush.Dispose(); $path.Dispose()
}

# ------------------------------------------------------------------ og.png
$W = 1200; $H = 630
$c = New-Canvas $W $H
$g = $c.Graphics
$g.Clear((New-Color 255 (Token 'bg')))
Fill-Glow $g 600 -40 760 430 92 (Token 'accent')
Fill-Glow $g 1030 140 420 260 34 (Token 'accent-2')

# Faint 64px grid that fades out away from the top-centre (mirrors the site background).
$cell = 64
for ($gx = 0; $gx -le $W; $gx += $cell) {
  for ($gy = 0; $gy -lt $H; $gy += $cell) {
    $dx = ($gx - 600) / 640.0; $dy = ($gy + 32) / 420.0
    $a = [int][Math]::Max(0, 26 * (1 - [Math]::Sqrt($dx * $dx + $dy * $dy)))
    if ($a -gt 0) {
      $pen = New-Object System.Drawing.Pen((New-Color $a '#ffffff'), 1)
      $g.DrawLine($pen, $gx, $gy, $gx, $gy + $cell)
      $g.DrawLine($pen, $gx, $gy, $gx + $cell, $gy)
      $pen.Dispose()
    }
  }
}

Draw-Mark $g 96 96 72
$fontBrand = New-Object System.Drawing.Font('Segoe UI Semibold', 40, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$white = New-Object System.Drawing.SolidBrush((New-Color 255 (Token 'text')))
$g.DrawString('SideFX', $fontBrand, $white, 186, 107)

$fontTitle = New-Object System.Drawing.Font('Segoe UI Semibold', 66, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$g.DrawString('The product development', $fontTitle, $white, 88, 300)
$rect2 = New-Object System.Drawing.RectangleF(88, 384, 1040, 92)
$grad = New-Object System.Drawing.Drawing2D.LinearGradientBrush($rect2, (New-Color 255 '#ffffff'), (New-Color 255 (Token 'accent-3')), [System.Drawing.Drawing2D.LinearGradientMode]::Vertical)
$g.DrawString('system for teams and agents', $fontTitle, $grad, 88, 384)

$fontSub = New-Object System.Drawing.Font('Segoe UI', 26, [System.Drawing.FontStyle]::Regular, [System.Drawing.GraphicsUnit]::Pixel)
$muted = New-Object System.Drawing.SolidBrush((New-Color 255 (Token 'muted')))
$g.DrawString('From intent to shipped outcome.', $fontSub, $muted, 94, 512)

$line = New-Object System.Drawing.Pen((New-Color 40 '#ffffff'), 1)
$g.DrawLine($line, 96, 210, 1104, 210)
$c.Bitmap.Save((Join-Path $public 'img\og.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $c.Bitmap.Dispose()

# ------------------------------------------------------ apple-touch-icon.png
$c = New-Canvas 180 180
$g = $c.Graphics
$g.Clear((New-Color 255 (Token 'bg')))
Fill-Glow $g 90 40 150 120 80 (Token 'accent')
Draw-Mark $g 30 30 120
$c.Bitmap.Save((Join-Path $public 'apple-touch-icon.png'), [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $c.Bitmap.Dispose()

# ------------------------------------------------------------ favicon 32px
$c = New-Canvas 32 32
$g = $c.Graphics
$g.Clear([System.Drawing.Color]::Transparent)
Draw-Mark $g 0 0 32
$fav = Join-Path $PSScriptRoot '.favicon-32.png'
$c.Bitmap.Save($fav, [System.Drawing.Imaging.ImageFormat]::Png)
$g.Dispose(); $c.Bitmap.Dispose()

& node (Join-Path $PSScriptRoot 'png-to-ico.mjs') $fav (Join-Path $public 'favicon.ico')
if ($LASTEXITCODE -ne 0) { throw 'png-to-ico failed' }
Remove-Item $fav
Write-Host 'Generated public/img/og.png, public/apple-touch-icon.png, public/favicon.ico'
