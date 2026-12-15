# FinTracker PWA - LAN server (run as Administrator)
$port = 8765
$root = "C:\Users\shumi\finance-pwa"

# firewall rule (created once)
$ruleName = "FinTracker PWA (TCP $port)"
if (-not (Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue)) {
  New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Action Allow -Protocol TCP -LocalPort $port | Out-Null
  Write-Host "Firewall rule created: $ruleName"
}

$mime = @{
  ".html" = "text/html; charset=utf-8"
  ".css" = "text/css; charset=utf-8"
  ".js" = "application/javascript; charset=utf-8"
  ".svg" = "image/svg+xml"
  ".webmanifest" = "application/manifest+json"
  ".png" = "image/png"
}

try {
  $listener = New-Object System.Net.HttpListener
  $listener.Prefixes.Add("http://+:$port/")
  $listener.Start()
  Write-Host ""
  Write-Host "FinTracker is running!" -ForegroundColor Green
  Write-Host "On this PC:  http://localhost:$port/"
  Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" } | ForEach-Object {
    Write-Host "From phone (same Wi-Fi):  http://$($_.IPAddress):$port/" -ForegroundColor Cyan
  }
  Write-Host ""
  Write-Host "Keep this window open while using the app on your phone."
  Write-Host ""

  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $path = $ctx.Request.Url.AbsolutePath.TrimStart("/")
    if ([string]::IsNullOrEmpty($path)) { $path = "index.html" }
    $file = Join-Path $root $path
    if (Test-Path $file -PathType Leaf) {
      $bytes = [IO.File]::ReadAllBytes($file)
      $ext = [IO.Path]::GetExtension($file).ToLower()
      $ctx.Response.ContentType = if ($mime[$ext]) { $mime[$ext] } else { "application/octet-stream" }
      $ctx.Response.ContentLength64 = $bytes.Length
      $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
      Write-Host "$($ctx.Request.RemoteEndPoint)  $($ctx.Request.Url.AbsolutePath)"
    } else {
      $ctx.Response.StatusCode = 404
    }
    $ctx.Response.Close()
  }
} catch {
  Write-Host "Error: $_" -ForegroundColor Red
  Read-Host "Press Enter to exit"
}
