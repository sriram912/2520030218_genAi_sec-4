param(
  [switch]$NoPause
)

$ErrorActionPreference = 'Stop'

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RuntimeDir = Join-Path $RootDir '.runtime'
$PidsFile = Join-Path $RuntimeDir 'pids.json'

function Test-ProcessMatchesStamp {
  param(
    [int]$ProcessId,
    [string]$ExpectedStartTime
  )
  if ($ProcessId -le 0) { return $false }
  try {
    $proc = Get-Process -Id $ProcessId -ErrorAction Stop
    if ($ExpectedStartTime) {
      $actual = $proc.StartTime.ToUniversalTime().ToString('o')
      if ($actual -ne $ExpectedStartTime) { return $false }
    }
    return (-not $proc.HasExited)
  } catch {
    return $false
  }
}

function Get-DescendantPids {
  param([int]$ParentPid)
  $all = Get-CimInstance Win32_Process -ErrorAction SilentlyContinue
  $queue = New-Object System.Collections.Generic.Queue[int]
  $result = New-Object System.Collections.Generic.List[int]
  $queue.Enqueue($ParentPid)
  while ($queue.Count -gt 0) {
    $curr = $queue.Dequeue()
    foreach ($p in $all) {
      if ([int]$p.ParentProcessId -eq $curr -and [int]$p.ProcessId -ne $ParentPid) {
        if (-not $result.Contains([int]$p.ProcessId)) {
          $result.Add([int]$p.ProcessId)
          $queue.Enqueue([int]$p.ProcessId)
        }
      }
    }
  }
  return $result
}

function Stop-TrackedTree {
  param(
    [string]$Label,
    [int]$RootPid,
    [string]$StartTime,
    [array]$ChildEntries = @()
  )
  $stoppedCount = 0

  # Stop descendants first if root process matches tracked startTime
  if (Test-ProcessMatchesStamp -ProcessId $RootPid -ExpectedStartTime $StartTime) {
    $liveDescendants = Get-DescendantPids -ParentPid $RootPid
    # Reverse order so leaf node.exe processes exit cleanly
    [Array]::Reverse($liveDescendants)
    foreach ($dPid in $liveDescendants) {
      try {
        Stop-Process -Id $dPid -Force -ErrorAction SilentlyContinue
        $stoppedCount++
      } catch {}
    }

    try {
      $proc = Get-Process -Id $RootPid -ErrorAction SilentlyContinue
      if ($proc -and -not $proc.HasExited) {
        if ($proc.CloseMainWindow()) {
          $null = $proc.WaitForExit(2500)
        }
        if (-not $proc.HasExited) {
          Stop-Process -Id $RootPid -Force -ErrorAction SilentlyContinue
        }
        $stoppedCount++
      }
    } catch {}
  }

  # Also verify any directly recorded child PIDs (in case parent cmd.exe exited early)
  foreach ($entry in $ChildEntries) {
    if ($entry -and $entry.pid -and (Test-ProcessMatchesStamp -ProcessId ([int]$entry.pid) -ExpectedStartTime $entry.startTime)) {
      try {
        Stop-Process -Id ([int]$entry.pid) -Force -ErrorAction SilentlyContinue
        $stoppedCount++
      } catch {}
    }
  }

  if ($stoppedCount -gt 0) {
    Write-Host "[OK] Stopped $Label (root PID $RootPid)" -ForegroundColor Green
  } else {
    Write-Host "[INFO] $Label was not running" -ForegroundColor Yellow
  }
}

Write-Host ""
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "                  GREENCAMPUS SHUTDOWN                          " -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""

try {
  if (-not (Test-Path $PidsFile)) {
    Write-Host "[INFO] No active GreenCampus launcher state found (.runtime/pids.json absent)." -ForegroundColor Yellow
    Write-Host "[INFO] No unrelated Node.js processes or MySQL services were touched." -ForegroundColor Gray
    return
  }

  $state = Get-Content -Path $PidsFile -Raw | ConvertFrom-Json

  if ($state.frontend -and $state.frontend.pid) {
    Stop-TrackedTree -Label 'React frontend (Vite)' `
      -RootPid ([int]$state.frontend.pid) `
      -StartTime $state.frontend.startTime `
      -ChildEntries @($state.frontend.childPids)
  }

  if ($state.backend -and $state.backend.pid) {
    Stop-TrackedTree -Label 'Express backend' `
      -RootPid ([int]$state.backend.pid) `
      -StartTime $state.backend.startTime
  }

  Remove-Item -Path $PidsFile -Force -ErrorAction SilentlyContinue
  Get-ChildItem -Path $RuntimeDir -Filter '*.pid' -ErrorAction SilentlyContinue | Remove-Item -Force -ErrorAction SilentlyContinue

  Write-Host "[OK] Cleaned up launcher PID state (.runtime/pids.json)" -ForegroundColor Green
  Write-Host "[INFO] MySQL 8.0 Windows service was left running intentionally." -ForegroundColor Gray
  Write-Host ""
  Write-Host "GreenCampus local application processes have been stopped." -ForegroundColor Green
  Write-Host ""
} finally {
  if (-not $NoPause -and -not [Console]::IsInputRedirected) {
    Write-Host "Press any key to close this window..." -ForegroundColor DarkGray
    try { $null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown') } catch {}
  }
}
