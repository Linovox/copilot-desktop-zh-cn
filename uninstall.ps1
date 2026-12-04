# 卸载：恢复原始快捷方式，停止翻译器
$ErrorActionPreference = 'SilentlyContinue'

$root    = $PSScriptRoot
$backup  = Join-Path $root '.backup'
$exe     = Join-Path $env:LOCALAPPDATA 'Programs\GitHub Copilot\github.exe'
$desktop = [Environment]::GetFolderPath('Desktop')
$start   = Join-Path $env:APPDATA 'Microsoft\Windows\Start Menu\Programs'
$shell   = New-Object -ComObject WScript.Shell

# 停掉注入器（只停本项目的 node 进程）
Get-CimInstance Win32_Process -Filter "Name='node.exe'" |
  Where-Object { $_.CommandLine -like '*copilot-zh*' } |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }

$targets = @(
  @{ Path = Join-Path $desktop 'GitHub Copilot.lnk'; Name = 'desktop' },
  @{ Path = Join-Path $start   'GitHub Copilot.lnk'; Name = 'startmenu' }
)

foreach ($t in $targets) {
  $bak = Join-Path $backup ($t.Name + '.lnk')
  if (Test-Path $bak) {
    Copy-Item $bak $t.Path -Force
    Write-Host "[+] 已还原：$($t.Path)"
  } elseif (Test-Path $t.Path) {
    # 没有备份就重建一个指向原程序的快捷方式
    $sc = $shell.CreateShortcut($t.Path)
    $sc.TargetPath       = $exe
    $sc.WorkingDirectory = Split-Path -Parent $exe
    $sc.IconLocation     = $exe + ',0'
    $sc.Save()
    Write-Host "[+] 已重建：$($t.Path)"
  }
}

Write-Host ""
Write-Host "已恢复英文版。翻译器停止，界面在下次重绘时变回英文。" -ForegroundColor Green
Write-Host "如需彻底清除，直接删除本文件夹即可（应用本体从未被修改）。"
