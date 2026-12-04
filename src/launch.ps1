# 启动器：以调试模式启动 Copilot 并挂上中文注入器（由快捷方式以隐藏窗口调用）
$ErrorActionPreference = 'Continue'

$root = Split-Path -Parent $PSScriptRoot
$log  = Join-Path $root 'launch.log'
function Write-Log([string]$msg) {
  try { "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')  $msg" | Out-File -FilePath $script:log -Append -Encoding utf8 } catch {}
}

try {
  $exe = Join-Path $env:LOCALAPPDATA 'Programs\GitHub Copilot\github.exe'
  Write-Log "start; exists=$(Test-Path $exe)"
  if (-not (Test-Path $exe)) { exit 1 }

  function Test-Cdp {
    try {
      $c = New-Object Net.Sockets.TcpClient
      $c.Connect('127.0.0.1', 9222)
      $c.Close()
      return $true
    } catch { return $false }
  }

  $running = [bool](Get-Process github -ErrorAction SilentlyContinue)
  $cdp = Test-Cdp
  Write-Log "running=$running cdp=$cdp"

  # 已在运行但没有调试端口（例如从任务栏旧固定项启动），先关掉再带参数重启
  if ($running -and -not $cdp) {
    Write-Log 'closing instance without CDP'
    Stop-Process -Name github -Force
    Start-Sleep -Seconds 3
    $running = $false
  }

  if (-not $running) {
    $env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = '--remote-debugging-port=9222 --lang=zh-CN'
    Write-Log 'starting app'
    # 必须显式 Normal：宿主是隐藏窗口时，默认会把最小化状态遗传给应用
    Start-Process -FilePath $exe -WorkingDirectory (Split-Path -Parent $exe) -WindowStyle Normal
  } else {
    Write-Log 'app already running with CDP'
  }

  for ($i = 0; $i -lt 120; $i++) {
    if (Test-Cdp) { break }
    Start-Sleep -Milliseconds 500
  }
  Write-Log "cdp=$(Test-Cdp)"

  $node = (Get-Command node -ErrorAction SilentlyContinue).Source
  Write-Log "node=$node"
  if (-not $node) { exit 1 }
  if ($env:CZH_NOINJECT -eq '1') { exit 0 }

  # 隐藏窗口启动注入器：不产生任何可见窗口，也不留任务栏图标
  $inj = Join-Path $PSScriptRoot 'inject.js'
  Write-Log "spawn injector (hidden)"
  Start-Process -FilePath $node -ArgumentList ('"' + $inj + '"') -WindowStyle Hidden
} catch {
  Write-Log "ERROR: $($_.Exception.Message)"
}
