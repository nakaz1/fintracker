Add-Type -AssemblyName System.Drawing
$root = "C:\Users\shumi\finance-pwa"
function New-Icon([int]$size, [string]$file) {
  $bmp = New-Object System.Drawing.Bitmap $size, $size
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $g.Clear([System.Drawing.Color]::FromArgb(15, 23, 42))
  $s = $size / 512.0
  $green = [System.Drawing.Color]::FromArgb(52, 211, 153)
  $pen = New-Object System.Drawing.Pen $green, (36 * $s)
  $pen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $pen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $p = { param($x, $y) New-Object System.Drawing.PointF ($x * $s), ($y * $s) }
  $g.DrawLines($pen, @((& $p 128 344), (& $p 208 264), (& $p 272 312), (& $p 384 176)))
  $g.DrawLines($pen, @((& $p 312 176), (& $p 384 176), (& $p 384 248)))
  $blue = New-Object System.Drawing.SolidBrush ([System.Drawing.Color]::FromArgb(56, 189, 248))
  $g.FillEllipse($blue, (128 - 24) * $s, (344 - 24) * $s, 48 * $s, 48 * $s)
  $g.Dispose()
  $bmp.Save((Join-Path $root $file), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()
}
New-Icon 180 "apple-touch-icon.png"
New-Icon 192 "icon-192.png"
New-Icon 512 "icon-512.png"
Write-Host "icons done"
