# =========================================================
# 金沢工業大学 陸上競技部 サイト編集ツール ローカルサーバー (PowerShell予備版)
# Node.js が入っていないパソコン（引き継ぎ先など）でもそのまま動きます
# =========================================================
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$Root = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$AdminDir = $PSScriptRoot
$BackupDir = Join-Path $AdminDir "backups"
$ModifiedLog = Join-Path $AdminDir "changed-files.json"
$UploadDirName = "_アップロード用"
$UploadDir = Join-Path $Root $UploadDirName
$SessionToken = [guid]::NewGuid().ToString("N") + [guid]::NewGuid().ToString("N").Substring(0,16)
$NoOpen = $args -contains "--no-open"

$AllowedTextFiles = @(
  "js/data/news.js", "js/data/members.js", "js/data/schedule.js",
  "js/data/results.js", "js/data/records.js",
  "index.html", "news.html", "activity.html", "member.html",
  "schedule.html", "result.html", "University Record.html",
  "University Record_woman.html", "sinnyusei.html", "inquiry.html"
)
$UploadRegex = '^(img/(news|top|photo)/[A-Za-z0-9_.-]+\.(webp|jpg|jpeg|png)|file/(news/)?[A-Za-z0-9_.-]+\.pdf)$'
$Utf8NoBom = New-Object System.Text.UTF8Encoding($false)

$MimeTypes = @{
  ".html" = "text/html; charset=utf-8"
  ".css"  = "text/css; charset=utf-8"
  ".js"   = "application/javascript; charset=utf-8"
  ".json" = "application/json; charset=utf-8"
  ".webp" = "image/webp"
  ".jpg"  = "image/jpeg"
  ".jpeg" = "image/jpeg"
  ".png"  = "image/png"
  ".gif"  = "image/gif"
  ".svg"  = "image/svg+xml"
  ".ico"  = "image/x-icon"
  ".pdf"  = "application/pdf"
  ".txt"  = "text/plain; charset=utf-8"
}

function Resolve-SafePath([string]$rel) {
  $norm = ($rel -replace '\\','/') -replace '^/+',''
  $full = [System.IO.Path]::GetFullPath((Join-Path $Root $norm))
  if ($full -ne $Root -and -not $full.StartsWith($Root + [System.IO.Path]::DirectorySeparatorChar)) { return $null }
  return @{ Normalized = $norm; Full = $full }
}

function Get-MediaList {
  $images = @()
  $pdfs = @()
  $imgRoot = Join-Path $Root "img"
  if (Test-Path $imgRoot) {
    Get-ChildItem -Path $imgRoot -Recurse -File | Where-Object { $_.Extension -match '^\.(webp|jpg|jpeg|png|gif)$' } | Sort-Object LastWriteTime -Descending | ForEach-Object {
      $rel = $_.FullName.Substring($Root.Length + 1) -replace '\\','/'
      $images += @{ path = $rel; size = $_.Length; mtime = [int64](([datetimeoffset]$_.LastWriteTime).ToUnixTimeMilliseconds()) }
    }
  }
  $fileRoot = Join-Path $Root "file"
  if (Test-Path $fileRoot) {
    Get-ChildItem -Path $fileRoot -Recurse -File | Where-Object { $_.Extension -match '^\.pdf$' } | Sort-Object LastWriteTime -Descending | ForEach-Object {
      $rel = $_.FullName.Substring($Root.Length + 1) -replace '\\','/'
      $pdfs += @{ path = $rel; size = $_.Length; mtime = [int64](([datetimeoffset]$_.LastWriteTime).ToUnixTimeMilliseconds()) }
    }
  }
  return @{ images = $images; pdfs = $pdfs }
}

function Get-BackupList {
  if (-not (Test-Path $BackupDir)) { return @() }
  $list = @()
  Get-ChildItem -Path $BackupDir -Directory | Sort-Object Name -Descending | ForEach-Object {
    $mp = Join-Path $_.FullName "meta.json"
    if (Test-Path $mp) {
      try { $list += (Get-Content -Raw -Encoding UTF8 $mp | ConvertFrom-Json) } catch {}
    }
  }
  return $list
}

function New-Snapshot([string[]]$files, [string]$label) {
  if (-not (Test-Path $BackupDir)) { New-Item -ItemType Directory -Path $BackupDir -Force | Out-Null }
  $id = (Get-Date).ToString("yyyyMMdd_HHmmss")
  $dir = Join-Path $BackupDir $id
  $seq = 1
  while (Test-Path $dir) { $id = (Get-Date).ToString("yyyyMMdd_HHmmss") + "_" + $seq; $dir = Join-Path $BackupDir $id; $seq++ }
  New-Item -ItemType Directory -Path $dir -Force | Out-Null
  $saved = @()
  foreach ($rel in $files) {
    $src = Join-Path $Root $rel
    if (Test-Path $src) {
      $dst = Join-Path (Join-Path $dir "files") $rel
      $dstParent = Split-Path -Parent $dst
      if (-not (Test-Path $dstParent)) { New-Item -ItemType Directory -Path $dstParent -Force | Out-Null }
      Copy-Item -LiteralPath $src -Destination $dst -Force
      $saved += $rel
    }
  }
  $meta = @{ id = $id; createdAt = (Get-Date).ToString("o"); label = $label; files = $saved }
  [System.IO.File]::WriteAllText((Join-Path $dir "meta.json"), ($meta | ConvertTo-Json -Depth 6), $Utf8NoBom)
  Get-ChildItem -Path $BackupDir -Directory | Sort-Object Name -Descending | Select-Object -Skip 25 | ForEach-Object { Remove-Item -LiteralPath $_.FullName -Recurse -Force -ErrorAction SilentlyContinue }
  return $meta
}

function Read-ChangedLog {
  if (-not (Test-Path $ModifiedLog)) { return @() }
  try {
    $d = Get-Content -Raw -Encoding UTF8 $ModifiedLog | ConvertFrom-Json
    if ($null -eq $d) { return @() }
    return @($d)
  } catch { return @() }
}

function Add-ChangedLog([string[]]$paths) {
  $map = @{}
  foreach ($item in (Read-ChangedLog)) { $map[$item.path] = $item }
  $now = (Get-Date).ToString("o")
  foreach ($p in $paths) { $map[$p] = @{ path = $p; updatedAt = $now } }
  $arr = @($map.Values | Sort-Object updatedAt -Descending)
  [System.IO.File]::WriteAllText($ModifiedLog, (ConvertTo-Json -InputObject $arr -Depth 4), $Utf8NoBom)
  return $arr
}

function Get-SiteBytes {
  $total = [int64]0
  Get-ChildItem -LiteralPath $Root -Force | Where-Object {
    -not ($_.Name.StartsWith("_") -or $_.Name.StartsWith(".") -or $_.Name -match '\.(bat|cmd|ps1)$' -or $_.Name -match '使い方ガイド')
  } | ForEach-Object {
    if ($_.PSIsContainer) {
      Get-ChildItem -LiteralPath $_.FullName -Recurse -File -ErrorAction SilentlyContinue | ForEach-Object { $total += $_.Length }
    } else { $total += $_.Length }
  }
  return $total
}

function Export-UploadFolder {
  if (Test-Path -LiteralPath $UploadDir) { Remove-Item -LiteralPath $UploadDir -Recurse -Force }
  New-Item -ItemType Directory -Path $UploadDir -Force | Out-Null
  $copied = @(); $missing = @()
  foreach ($item in (Read-ChangedLog)) {
    $rp = Resolve-SafePath ([string]$item.path)
    if (-not $rp -or $rp.Normalized.StartsWith("_") -or -not (Test-Path -LiteralPath $rp.Full -PathType Leaf)) { $missing += [string]$item.path; continue }
    $dst = Join-Path $UploadDir $rp.Normalized
    $dstParent = Split-Path -Parent $dst
    if (-not (Test-Path -LiteralPath $dstParent)) { New-Item -ItemType Directory -Path $dstParent -Force | Out-Null }
    Copy-Item -LiteralPath $rp.Full -Destination $dst -Force
    $copied += $rp.Normalized
  }
  return @{ copied = $copied; missing = $missing }
}

function Send-HttpResponse($stream, [int]$status, [string]$statusText, [string]$contentType, [byte[]]$bodyBytes) {
  $header = "HTTP/1.1 $status $statusText`r`nContent-Type: $contentType`r`nCache-Control: no-store`r`nContent-Length: $($bodyBytes.Length)`r`nConnection: close`r`n`r`n"
  $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
  $stream.Write($headerBytes, 0, $headerBytes.Length)
  if ($bodyBytes.Length -gt 0) { $stream.Write($bodyBytes, 0, $bodyBytes.Length) }
}

function Send-Json($stream, [int]$status, $obj) {
  $json = ConvertTo-Json -InputObject $obj -Depth 10 -Compress
  $bytes = $Utf8NoBom.GetBytes($json)
  Send-HttpResponse $stream $status $(if ($status -eq 200) { "OK" } else { "Error" }) "application/json; charset=utf-8" $bytes
}

$Port = 3847
$Listener = $null
for ($i = 0; $i -lt 20; $i++) {
  try {
    $l = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, ($Port + $i))
    $l.Start()
    $Listener = $l
    $Port = $Port + $i
    break
  } catch {}
}
if (-not $Listener) { Write-Error "ローカルサーバーのポートを開けませんでした。"; exit 1 }

$Url = "http://127.0.0.1:$Port/_admin/"
Write-Host "========================================================="
Write-Host "  金沢工業大学 陸上競技部 サイト編集ツール (PowerShell版)"
Write-Host ""
Write-Host "  ブラウザで編集画面が自動で開きます。"
Write-Host "  開かないときは、このアドレスをブラウザに貼り付けてください:"
Write-Host "    $Url"
Write-Host "---------------------------------------------------------"
Write-Host "  ※ 編集している間は、この黒い画面を閉じないでください。"
Write-Host "  ※ 終わったら「保存」してから、ブラウザとこの画面を閉じてOKです。"
Write-Host "========================================================="
if (-not $NoOpen) { Start-Process $Url }

while ($true) {
  $client = $Listener.AcceptTcpClient()
  try {
    $stream = $client.GetStream()
    $stream.ReadTimeout = 15000
    $ms = New-Object System.IO.MemoryStream
    $buf = New-Object byte[] 8192
    $headerEnd = -1
    while ($headerEnd -lt 0) {
      $read = $stream.Read($buf, 0, $buf.Length)
      if ($read -le 0) { break }
      $ms.Write($buf, 0, $read)
      $arr = $ms.ToArray()
      $txt = [System.Text.Encoding]::ASCII.GetString($arr, 0, [Math]::Min($arr.Length, 16384))
      $idx = $txt.IndexOf("`r`n`r`n")
      if ($idx -ge 0) { $headerEnd = $idx + 4 }
    }
    if ($headerEnd -lt 0) { $client.Close(); continue }
    $allBytes = $ms.ToArray()
    $headerText = [System.Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEnd)
    $lines = $headerText -split "`r`n"
    $reqParts = $lines[0] -split " "
    $method = $reqParts[0]
    $rawUrl = $reqParts[1]
    $headers = @{}
    for ($k = 1; $k -lt $lines.Length; $k++) {
      $colon = $lines[$k].IndexOf(":")
      if ($colon -gt 0) {
        $headers[$lines[$k].Substring(0, $colon).Trim().ToLowerInvariant()] = $lines[$k].Substring($colon + 1).Trim()
      }
    }
    if ($headers["host"] -notmatch '^(127\.0\.0\.1|localhost)(:\d+)?$') {
      Send-Json $stream 403 @{ ok = $false; error = "Forbidden host" }
      $client.Close(); continue
    }
    $contentLength = if ($headers.ContainsKey("content-length")) { [int]$headers["content-length"] } else { 0 }
    $bodyStart = $headerEnd
    while (($ms.Length - $bodyStart) -lt $contentLength) {
      $read = $stream.Read($buf, 0, $buf.Length)
      if ($read -le 0) { break }
      $ms.Write($buf, 0, $read)
    }
    $allBytes = $ms.ToArray()
    $qIdx = $rawUrl.IndexOf("?")
    $rawPath = if ($qIdx -ge 0) { $rawUrl.Substring(0, $qIdx) } else { $rawUrl }
    $pathname = [System.Uri]::UnescapeDataString($rawPath)

    if ($pathname.StartsWith("/_admin/api/")) {
      if ($method -eq "GET" -and $pathname -eq "/_admin/api/info") {
        $media = Get-MediaList
        Send-Json $stream 200 @{
          ok = $true; token = $SessionToken; engine = "powershell";
          images = @($media.images); pdfs = @($media.pdfs);
          backups = @(Get-BackupList); changedFiles = @(Read-ChangedLog);
          siteBytes = (Get-SiteBytes); uploadDirName = $UploadDirName; uploadDirExists = (Test-Path -LiteralPath $UploadDir)
        }
        $client.Close(); continue
      }
      if ($method -ne "POST" -or $headers["x-kit-token"] -ne $SessionToken) {
        Send-Json $stream 403 @{ ok = $false; error = "セッションが無効です。再読み込みしてください。" }
        $client.Close(); continue
      }
      $bodyJson = if ($contentLength -gt 0) { $Utf8NoBom.GetString($allBytes, $bodyStart, $contentLength) | ConvertFrom-Json } else { @{} }

      if ($pathname -eq "/_admin/api/upload") {
        $rel = ($bodyJson.path -replace '\\','/') -replace '^/+',''
        if ($rel -notmatch $UploadRegex) { Send-Json $stream 400 @{ ok = $false; error = "許可されていないパスです" }; $client.Close(); continue }
        $resPath = Resolve-SafePath $rel
        $b64 = $bodyJson.base64 -replace '^data:[^;]+;base64,',''
        $fileBytes = [Convert]::FromBase64String($b64)
        if (Test-Path $resPath.Full) { New-Snapshot @($resPath.Normalized) ("上書き前バックアップ: " + $resPath.Normalized) | Out-Null }
        $parent = Split-Path -Parent $resPath.Full
        if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
        [System.IO.File]::WriteAllBytes($resPath.Full, $fileBytes)
        $cf = Add-ChangedLog @($resPath.Normalized)
        Send-Json $stream 200 @{ ok = $true; path = $resPath.Normalized; size = $fileBytes.Length; changedFiles = @($cf) }
        $client.Close(); continue
      }

      if ($pathname -eq "/_admin/api/save") {
        $props = @($bodyJson.files.PSObject.Properties)
        $keys = @($props | ForEach-Object { $_.Name })
        foreach ($k in $keys) {
          if ($AllowedTextFiles -notcontains $k) { Send-Json $stream 400 @{ ok = $false; error = "許可されていないファイル: $k" }; $client.Close(); continue 2 }
        }
        $bk = New-Snapshot $keys ([string]$bodyJson.label)
        foreach ($p in $props) {
          $rp = Resolve-SafePath $p.Name
          [System.IO.File]::WriteAllText($rp.Full, [string]$p.Value, $Utf8NoBom)
        }
        $cf = Add-ChangedLog $keys
        Send-Json $stream 200 @{ ok = $true; backup = $bk; savedFiles = $keys; backups = @(Get-BackupList); changedFiles = @($cf) }
        $client.Close(); continue
      }

      if ($pathname -eq "/_admin/api/restore") {
        $id = [string]$bodyJson.backupId
        if ($id -notmatch '^\d{8}_\d{6}(_\d+)?$') { Send-Json $stream 400 @{ ok = $false; error = "不正なバックアップIDです" }; $client.Close(); continue }
        $bDir = Join-Path $BackupDir $id
        $metaPath = Join-Path $bDir "meta.json"
        if (-not (Test-Path $metaPath)) { Send-Json $stream 404 @{ ok = $false; error = "バックアップが見つかりません" }; $client.Close(); continue }
        $meta = Get-Content -Raw -Encoding UTF8 $metaPath | ConvertFrom-Json
        New-Snapshot @($meta.files) "復元前の自動バックアップ" | Out-Null
        $restored = @()
        foreach ($rel in $meta.files) {
          $rp = Resolve-SafePath $rel
          $src = Join-Path (Join-Path $bDir "files") $rel
          if ($rp -and (Test-Path $src)) {
            $parent = Split-Path -Parent $rp.Full
            if (-not (Test-Path $parent)) { New-Item -ItemType Directory -Path $parent -Force | Out-Null }
            Copy-Item -LiteralPath $src -Destination $rp.Full -Force
            $restored += $rel
          }
        }
        $cf = Add-ChangedLog $restored
        Send-Json $stream 200 @{ ok = $true; restored = $restored; backups = @(Get-BackupList); changedFiles = @($cf) }
        $client.Close(); continue
      }

      if ($pathname -eq "/_admin/api/clear-changed") {
        if (Test-Path $ModifiedLog) { Remove-Item -LiteralPath $ModifiedLog -Force }
        if (Test-Path -LiteralPath $UploadDir) { Remove-Item -LiteralPath $UploadDir -Recurse -Force }
        Send-Json $stream 200 @{ ok = $true; changedFiles = @() }
        $client.Close(); continue
      }

      if ($pathname -eq "/_admin/api/export-upload") {
        $ex = Export-UploadFolder
        if (@($ex.copied).Count -gt 0 -and -not $NoOpen) { Start-Process explorer.exe -ArgumentList ('"' + $UploadDir + '"') }
        Send-Json $stream 200 @{ ok = $true; copied = @($ex.copied); missing = @($ex.missing); dirName = $UploadDirName }
        $client.Close(); continue
      }

      if ($pathname -eq "/_admin/api/open-folder") {
        $which = [string]$bodyJson.which
        $target = if ($which -eq "upload") { $UploadDir } elseif ($which -eq "site") { $Root } else { $null }
        if (-not $target -or -not (Test-Path -LiteralPath $target)) { Send-Json $stream 404 @{ ok = $false; error = "フォルダが見つかりません" }; $client.Close(); continue }
        if (-not $NoOpen) { Start-Process explorer.exe -ArgumentList ('"' + $target + '"') }
        Send-Json $stream 200 @{ ok = $true }
        $client.Close(); continue
      }
    }

    $relPath = $pathname
    if ($relPath -eq "/") { $relPath = "/index.html" }
    elseif ($relPath -eq "/_admin" -or $relPath -eq "/_admin/") { $relPath = "/_admin/index.html" }
    $resolved = Resolve-SafePath $relPath
    if (-not $resolved -or $resolved.Normalized.StartsWith("_admin/backups/")) {
      Send-HttpResponse $stream 404 "Not Found" "text/plain; charset=utf-8" ($Utf8NoBom.GetBytes("Not Found"))
      $client.Close(); continue
    }
    $target = $resolved.Full
    if (Test-Path $target -PathType Container) { $target = Join-Path $target "index.html" }
    if (-not (Test-Path $target -PathType Leaf)) {
      Send-HttpResponse $stream 404 "Not Found" "text/plain; charset=utf-8" ($Utf8NoBom.GetBytes("Not Found"))
      $client.Close(); continue
    }
    $ext = [System.IO.Path]::GetExtension($target).ToLowerInvariant()
    $ct = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { "application/octet-stream" }
    $fileBytes = [System.IO.File]::ReadAllBytes($target)
    Send-HttpResponse $stream 200 "OK" $ct $fileBytes
  } catch {
    try { Send-Json $stream 500 @{ ok = $false; error = $_.Exception.Message } } catch {}
  } finally {
    $client.Close()
  }
}
