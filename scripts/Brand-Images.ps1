Add-Type -AssemblyName System.Drawing

$root = Join-Path (Split-Path -Parent $PSScriptRoot) "apps\web\public"
$brand = Join-Path $root "brand"
$eMin = [char]0x00E9
$eMaj = [char]0x00C9

# Fraunces (OFL) est livré dans le dépôt : les images sociales gardent la
# typographie du site même sur une machine où la police n'est pas installée.
$fontPath = Join-Path $PSScriptRoot "fonts\Fraunces.ttf"
$privateFonts = New-Object System.Drawing.Text.PrivateFontCollection
$displayFamily = "Georgia"
if (Test-Path $fontPath) {
  $privateFonts.AddFontFile($fontPath)
  $displayFamily = $privateFonts.Families[0].Name
}

function New-RoundedPath([single]$x, [single]$y, [single]$w, [single]$h, [single]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

# Symbole : une bulle de parole dont le trait est un pouls.
# Grille 64 x 64, bulle 8..56 / 12..46 (rayon 12), queue en bas à gauche.
function New-BubblePath([single]$x, [single]$y, [single]$size) {
  $s = $size / 64.0
  $l = $x + 8 * $s
  $t = $y + 12 * $s
  $w = 48 * $s
  $h = 34 * $s
  $r = 12 * $s
  $d = $r * 2
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $p.AddArc($l, $t, $d, $d, 180, 90)
  $p.AddLine($l + $r, $t, $l + $w - $r, $t)
  $p.AddArc($l + $w - $d, $t, $d, $d, 270, 90)
  $p.AddLine($l + $w, $t + $r, $l + $w, $t + $h - $r)
  $p.AddArc($l + $w - $d, $t + $h - $d, $d, $d, 0, 90)
  $p.AddLine($l + $w - $r, $t + $h, $l + 32 * $s, $t + $h)
  $p.AddLine($l + 32 * $s, $t + $h, $l + 20 * $s, $y + 55 * $s)
  $p.AddLine($l + 20 * $s, $y + 55 * $s, $l + 20 * $s, $t + $h)
  $p.AddLine($l + 20 * $s, $t + $h, $l + $r, $t + $h)
  $p.AddArc($l, $t + $h - $d, $d, $d, 90, 90)
  $p.AddLine($l, $t + $h - $r, $l, $t + $r)
  $p.CloseFigure()
  return $p
}

function Draw-Symbol($g, [single]$x, [single]$y, [single]$size, [string]$color, [double]$stroke, [switch]$Filled) {
  $s = $size / 64.0
  $pen = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml($color)), ([single]($stroke * $s))
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $bubble = New-BubblePath $x $y $size

  if ($Filled) {
    $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($color))
    $g.FillPath($brush, $bubble)
    $brush.Dispose()
    $pulse = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml("#0F5F58")), ([single]((6.5 * 1.18) * $s))
  } else {
    $g.DrawPath($pen, $bubble)
    $pulse = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml($color)), ([single]((5.5 * 1.18) * $s))
  }

  $pulse.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pulse.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pulse.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $pulsePath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $coords = @(@(17, 31), @(24, 31), @(28, 23), @(34, 39), @(38, 31), @(47, 31))
  $pts = @()
  foreach ($c in $coords) {
    $pts += [System.Drawing.PointF]::new([single]($x + $c[0] * $s), [single]($y + $c[1] * $s))
  }
  $pulsePath.AddLines($pts)
  $g.DrawPath($pulse, $pulsePath)

  $pen.Dispose(); $pulse.Dispose(); $bubble.Dispose(); $pulsePath.Dispose()
}

function Draw-BubbleOnly($g, [single]$x, [single]$y, [single]$size) {
  $brush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml("#FFFFFF"))
  $bubble = New-BubblePath $x $y $size
  $g.FillPath($brush, $bubble)
  $bubble.Dispose()
  $brush.Dispose()
}

function Save-AppIcon([int]$size, [string]$file, [double]$contentRatio) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::Transparent)

  $radius = if ($contentRatio -lt 1) { ($size * 14 / 64) } else { 0 }
  $bg = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml("#0F5F58"))
  if ($radius -gt 0) {
    $path = New-RoundedPath 0 0 $size $size $radius
    $g.FillPath($bg, $path)
    $path.Dispose()
  } else {
    $g.FillRectangle($bg, 0, 0, $size, $size)
  }

  # À 16 px, seul le contour de la bulle survit : on agrandit le symbole et on
  # laisse tomber le pouls. Au-delà, la version pleine puis la version trait.
  if ($size -le 32) {
    Draw-BubbleOnly $g ($size * 0.08) ($size * 0.08) ($size * 0.84)
  } elseif ($size -le 192) {
    $content = $size * $contentRatio
    Draw-Symbol $g (($size - $content) / 2) (($size - $content) / 2) $content "#FFFFFF" 6 -Filled
  } else {
    $content = $size * $contentRatio
    Draw-Symbol $g (($size - $content) / 2) (($size - $content) / 2) $content "#FFFFFF" 6
  }

  $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
  $bg.Dispose()
  $g.Dispose()
  $bmp.Dispose()
  Write-Host ("icon " + $size + " -> " + $file)
}

Save-AppIcon 16 (Join-Path $brand "favicon-16.png") 1.0
Save-AppIcon 180 (Join-Path $brand "apple-touch-icon.png") 0.78
Save-AppIcon 192 (Join-Path $brand "icon-192.png") 0.72
Save-AppIcon 512 (Join-Path $brand "icon-512.png") 0.72
Save-AppIcon 512 (Join-Path $brand "icon-maskable-512.png") 0.56

function New-OgImage([string]$file, [string]$background, [string]$ink, [string]$muted, [string]$tile) {
  $w = 1200
  $h = 630
  $bmp = New-Object System.Drawing.Bitmap $w, $h
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.TextRenderingHint = [System.Drawing.Text.TextRenderingHint]::AntiAliasGridFit
  $bg = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($background))
  $g.FillRectangle($bg, 0, 0, $w, $h)

  $line = New-Object System.Drawing.Pen ([System.Drawing.ColorTranslator]::FromHtml($muted)), 1
  $g.DrawLine($line, 80, 96, 1120, 96)

  $labelFont = New-Object System.Drawing.Font "Segoe UI", 15, ([System.Drawing.FontStyle]::Bold)
  $wordFont = New-Object System.Drawing.Font $displayFamily, 76, ([System.Drawing.FontStyle]::Regular)
  $subFont = New-Object System.Drawing.Font "Segoe UI", 23, ([System.Drawing.FontStyle]::Regular)
  $inkBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($ink))
  $mutedBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($muted))

  $label = "INFORMATION SANT" + $eMaj + " SOURC" + $eMaj + "E"
  if ($null -eq $eMin) { $eMin = [char]0x00E9 }
  $g.DrawString($label, $labelFont, $mutedBrush, 80, 52)
  $g.DrawString("MediAssist", $wordFont, $inkBrush, 76, 258)
  $sub = "R" + $eMin + "ponses courtes, sources cit" + $eMin + "es, aucun diagnostic."
  $g.DrawString($sub, $subFont, $mutedBrush, 82, 392)

  # Pastille du symbole, à droite.
  $tileBrush = New-Object System.Drawing.SolidBrush ([System.Drawing.ColorTranslator]::FromHtml($tile))
  $tilePath = New-RoundedPath 900 250 220 220 48
  $g.FillPath($tileBrush, $tilePath)
  Draw-Symbol $g 930 280 160 "#FFFFFF" 6

  $bmp.Save($file, [System.Drawing.Imaging.ImageFormat]::Png)
  $bg.Dispose(); $line.Dispose(); $labelFont.Dispose(); $wordFont.Dispose(); $subFont.Dispose()
  $inkBrush.Dispose(); $mutedBrush.Dispose(); $tileBrush.Dispose(); $tilePath.Dispose()
  $g.Dispose(); $bmp.Dispose()
  Write-Host ("og -> " + $file)
}

New-OgImage (Join-Path $brand "og-image.png") "#F5F7FA" "#0B4A44" "#5B6B7A" "#0F5F58"
New-OgImage (Join-Path $brand "og-image-dark.png") "#0B2B27" "#FFFFFF" "#9FB6B0" "#124C46"
