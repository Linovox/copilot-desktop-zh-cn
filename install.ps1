# 安装：把现有的 GitHub Copilot 快捷方式改成"带中文的启动器"
# 用法：右键 → 使用 PowerShell 运行；或 powershell -ExecutionPolicy Bypass -File install.ps1
$ErrorActionPreference = 'Stop'

$root    = $PSScriptRoot
$launch  = Join-Path $root 'src\launch.ps1'
$batch   = Join-Path $root 'src\start-zh.cmd'
$exe     = Join-Path $env:LOCALAPPDATA 'Programs\GitHub Copilot\github.exe'
$backup  = Join-Path $root '.backup'
$desktop = [Environment]::GetFolderPath('Desktop')
$start   = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'

if (-not (Test-Path $exe)) {
  Write-Host "[x] 没找到 GitHub Copilot：$exe" -ForegroundColor Red
  Write-Host "    请先安装官方桌面版：https://github.com/features/ai/github-app"
  exit 1
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "[x] 没找到 Node.js，请先安装 Node.js 18+：https://nodejs.org" -ForegroundColor Red
  exit 1
}

New-Item -ItemType Directory -Force -Path $backup | Out-Null
$shell = New-Object -ComObject WScript.Shell

$targets = @(
  @{ Path = Join-Path $desktop 'GitHub Copilot.lnk'; Name = 'desktop' },
  @{ Path = Join-Path $start   'GitHub Copilot.lnk'; Name = 'startmenu' }
)

foreach ($t in $targets) {
  if (Test-Path $t.Path) {
    Copy-Item $t.Path (Join-Path $backup ($t.Name + '.lnk')) -Force
  }
  $sc = $shell.CreateShortcut($t.Path)
  $sc.TargetPath       = Join-Path $PSHOME 'powershell.exe'
  $sc.Arguments        = '-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "' + $launch + '"'
  $sc.WorkingDirectory = Split-Path -Parent $exe
  $sc.WindowStyle      = 1
  $sc.IconLocation     = $exe + ',0'
  $sc.Description      = 'GitHub Copilot (Chinese UI)'
  $sc.Save()
  Write-Host "[+] 已改写：$($t.Path)"
}

# 老版本留下的独立图标，清理掉
$legacy = Join-Path $desktop 'GitHub Copilot 中文版.cmd'
if (Test-Path $legacy) { Remove-Item $legacy -Force; Write-Host "[+] 已移除旧图标：GitHub Copilot 中文版.cmd" }

Write-Host ""
Write-Host "安装完成。现在点桌面的 GitHub Copilot 图标就是中文版了。" -ForegroundColor Green
Write-Host "第一次启动会慢几秒（等界面开调试端口），之后正常。"
Write-Host "卸载：右键 uninstall.ps1 → 使用 PowerShell 运行。"
