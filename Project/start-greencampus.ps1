param(
  [switch]$NoBrowser,
  [switch]$NoPause
)

$ErrorActionPreference = 'Stop'

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ServerDir = Join-Path $RootDir 'server'
$RuntimeDir = Join-Path $RootDir '.runtime'
$PidsFile = Join-Path $RuntimeDir 'pids.json'
$BackendOutLog = Join-Path $RuntimeDir 'backend.log'
$BackendErrLog = Join-Path $RuntimeDir 'backend.err.log'
$FrontendOutLog = Join-Path $RuntimeDir 'frontend.log'
$FrontendErrLog = Join-Path $RuntimeDir 'frontend.err.log'

if (-not (Test-Path $RuntimeDir)) {
  New-Item -ItemType Directory -Path $RuntimeDir -Force | Out-Null
}

function Write-StepResult {
  param(
    [string]$Tag,
    [string]$Message,
    [ConsoleColor]$Color = [ConsoleColor]::Gray
  )
  Write-Host ("[{0}] " -f $Tag) -ForegroundColor $Color -NoNewline
  Write-Host $Message
}

function Read-EnvMapSafe {
  param([string]$EnvPath)
  $map = @{}
  if (-not (Test-Path $EnvPath)) { return $map }
  foreach ($line in (Get-Content -Path $EnvPath -ErrorAction SilentlyContinue)) {
    if ($line -match '^\s*#') { continue }
    if ($line -match '^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=(.*)$') {
      $map[$Matches[1]] = $Matches[2].Trim()
    }
  }
  return $map
}

function Test-PortOpen {
  param(
    [string]$TargetHost = '127.0.0.1',
    [int]$Port,
    [int]$TimeoutMs = 1500
  )
  $client = New-Object System.Net.Sockets.TcpClient
  try {
    $async = $client.BeginConnect($TargetHost, $Port, $null, $null)
    if (-not $async.AsyncWaitHandle.WaitOne($TimeoutMs, $false)) {
      return $false
    }
    $client.EndConnect($async)
    return $true
  } catch {
    return $false
  } finally {
    $client.Close()
  }
}

function Get-ListeningPid {
  param([int]$Port)
  try {
    $conn = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
    if ($conn) { return [int]$conn.OwningProcess }
  } catch {}
  return $null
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

function Test-ProcessAliveWithStamp {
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

function Find-ChromeExecutable {
  $candidates = @(
    "$env:ProgramFiles\Google\Chrome\Application\chrome.exe",
    "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe",
    "$env:LocalAppData\Google\Chrome\Application\chrome.exe"
  )
  foreach ($c in $candidates) {
    if ($c -and (Test-Path $c)) { return $c }
  }
  return $null
}

function Load-State {
  if (Test-Path $PidsFile) {
    try {
      return (Get-Content -Path $PidsFile -Raw | ConvertFrom-Json)
    } catch {}
  }
  return $null
}

function Save-State {
  param($StateObj)
  $StateObj | ConvertTo-Json -Depth 6 | Set-Content -Path $PidsFile -Encoding UTF8
}

Write-Host ""
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host "                 GREENCAMPUS LOCAL LAUNCHER                     " -ForegroundColor Cyan
Write-Host "================================================================" -ForegroundColor Cyan
Write-Host ""

$newlyStartedBackendPid = $null
$newlyStartedFrontendPid = $null

try {
  # ── 1. Check Node.js ────────────────────────────────────────────
  $nodeCmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $nodeCmd) {
    Write-StepResult 'FAIL' 'Node.js is not installed or not in PATH.' Red
    exit 1
  }
  $nodeVersion = (& node -v).Trim()
  Write-StepResult 'OK' "Node.js ($nodeVersion)" Green

  # ── 2. Check Dependencies ───────────────────────────────────────
  $rootModules = Join-Path $RootDir 'node_modules'
  $serverModules = Join-Path $ServerDir 'node_modules'
  if (-not (Test-Path $rootModules)) {
    Write-StepResult 'FAIL' 'Frontend dependencies missing (run pnpm install in project root).' Red
    exit 1
  }
  Write-StepResult 'OK' 'Frontend dependencies' Green

  if (-not (Test-Path $serverModules)) {
    Write-StepResult 'FAIL' 'Backend dependencies missing (run pnpm install in server/).' Red
    exit 1
  }
  Write-StepResult 'OK' 'Backend dependencies' Green

  # Determine configured package manager (prefer pnpm when pnpm-lock.yaml exists)
  $pkgManager = 'npm'
  if ((Test-Path (Join-Path $RootDir 'pnpm-lock.yaml')) -and (Get-Command pnpm -ErrorAction SilentlyContinue)) {
    $pkgManager = 'pnpm'
  } elseif (-not (Get-Command npm -ErrorAction SilentlyContinue)) {
    Write-StepResult 'FAIL' 'Neither pnpm nor npm is available in PATH.' Red
    exit 1
  }

  # ── 3. Check Environment Files Safely (Never print secrets) ─────
  $rootEnvPath = Join-Path $RootDir '.env'
  $serverEnvPath = Join-Path $ServerDir '.env'
  if (-not (Test-Path $serverEnvPath)) {
    Write-StepResult 'FAIL' 'Missing server/.env file. Copy server/.env.example to server/.env and configure it.' Red
    exit 1
  }
  $serverEnv = Read-EnvMapSafe -EnvPath $serverEnvPath
  $backendPort = if ($serverEnv['PORT'] -match '^\d+$') { [int]$serverEnv['PORT'] } else { 3001 }
  $dbHost = if ($serverEnv['DB_HOST']) { $serverEnv['DB_HOST'] } else { 'localhost' }
  $dbPort = if ($serverEnv['DB_PORT'] -match '^\d+$') { [int]$serverEnv['DB_PORT'] } else { 3306 }
  $dbName = if ($serverEnv['DB_NAME']) { $serverEnv['DB_NAME'] } else { 'greencampus_db' }
  $geminiConfigured = [bool]($serverEnv['GEMINI_API_KEY'] -and $serverEnv['GEMINI_API_KEY'].Length -gt 0)

  # ── 4. Check / Start MySQL 8.0 Windows Service & Port ──────────
  $mysqlService = Get-Service -Name 'MySQL80' -ErrorAction SilentlyContinue
  if (-not $mysqlService) {
    $mysqlService = Get-Service | Where-Object { $_.Name -like '*mysql*' } | Select-Object -First 1
  }
  if ($mysqlService) {
    if ($mysqlService.Status -ne 'Running') {
      Write-StepResult 'INFO' "Starting Windows service $($mysqlService.Name)..." Yellow
      try {
        Start-Service -Name $mysqlService.Name -ErrorAction Stop
        $mysqlService.WaitForStatus('Running', (New-TimeSpan -Seconds 15))
        Write-StepResult 'OK' "MySQL 8.0 ($($mysqlService.Name) started)" Green
      } catch {
        Write-StepResult 'FAIL' "MySQL service $($mysqlService.Name) is stopped and requires Administrator privileges to start. Run 'net start $($mysqlService.Name)' in an elevated PowerShell." Red
        exit 1
      }
    } else {
      Write-StepResult 'OK' "MySQL 8.0 ($($mysqlService.Name) Running)" Green
    }
  } else {
    Write-StepResult 'WARN' 'MySQL Windows service entry not found; checking TCP port directly.' Yellow
  }

  $mysqlCheckHost = if ($dbHost -eq 'localhost') { '127.0.0.1' } else { $dbHost }
  if (-not (Test-PortOpen -TargetHost $mysqlCheckHost -Port $dbPort -TimeoutMs 2500)) {
    Write-StepResult 'FAIL' "MySQL port ${dbHost}:${dbPort} is not reachable." Red
    exit 1
  }

  # ── 5. Detect Existing Launcher State ───────────────────────────
  $prevState = Load-State
  $backendPid = $null
  $backendStart = $null
  $backendReused = $false
  $frontendPid = $null
  $frontendStart = $null
  $frontendUrl = $null
  $frontendReused = $false
  $browserAlreadyOpened = $false

  if ($prevState) {
    if ($prevState.backend -and (Test-ProcessAliveWithStamp -ProcessId ([int]$prevState.backend.pid) -ExpectedStartTime $prevState.backend.startTime)) {
      $backendPid = [int]$prevState.backend.pid
      $backendStart = $prevState.backend.startTime
      $backendReused = $true
    }
    if ($prevState.frontend -and (Test-ProcessAliveWithStamp -ProcessId ([int]$prevState.frontend.pid) -ExpectedStartTime $prevState.frontend.startTime)) {
      $frontendPid = [int]$prevState.frontend.pid
      $frontendStart = $prevState.frontend.startTime
      $frontendUrl = $prevState.frontend.url
      $frontendReused = $true
    }
    $browserAlreadyOpened = [bool]$prevState.browserOpened
  }

  # ── 6. Start or Reuse Express Backend ───────────────────────────
  if (-not $backendReused) {
    if (Test-PortOpen -TargetHost '127.0.0.1' -Port $backendPort -TimeoutMs 800) {
      $existingOwner = Get-ListeningPid -Port $backendPort
      Write-StepResult 'FAIL' "Backend port $backendPort is already in use by external process PID $existingOwner. Free port $backendPort or stop the conflicting process." Red
      exit 1
    }

    Remove-Item $BackendOutLog, $BackendErrLog -Force -ErrorAction SilentlyContinue
    $bProc = Start-Process -FilePath 'node' `
      -ArgumentList 'server/server.js' `
      -WorkingDirectory $RootDir `
      -WindowStyle Hidden `
      -RedirectStandardOutput $BackendOutLog `
      -RedirectStandardError $BackendErrLog `
      -PassThru

    $backendPid = [int]$bProc.Id
    $backendStart = $bProc.StartTime.ToUniversalTime().ToString('o')
    $newlyStartedBackendPid = $backendPid
  }

  # Wait for backend health check
  $health = $null
  $healthHttpStatus = 0
  $deadline = (Get-Date).AddSeconds(25)
  while ((Get-Date) -lt $deadline) {
    if ($newlyStartedBackendPid) {
      $alive = Get-Process -Id $newlyStartedBackendPid -ErrorAction SilentlyContinue
      if (-not $alive -or $alive.HasExited) {
        Write-StepResult 'FAIL' "Express backend exited unexpectedly. Inspect .runtime/backend.log and .runtime/backend.err.log." Red
        if (Test-Path $BackendErrLog) {
          Get-Content $BackendErrLog -Tail 15 | ForEach-Object { Write-Host "  $_" -ForegroundColor DarkRed }
        }
        exit 1
      }
    }

    try {
      $resp = Invoke-WebRequest -Uri "http://127.0.0.1:$backendPort/api/health/database" -UseBasicParsing -TimeoutSec 4 -ErrorAction Stop
      $healthHttpStatus = [int]$resp.StatusCode
      $health = $resp.Content | ConvertFrom-Json
      break
    } catch {
      if ($_.Exception.Response) {
        $healthHttpStatus = [int]$_.Exception.Response.StatusCode
        try {
          $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
          $health = ($reader.ReadToEnd()) | ConvertFrom-Json
          break
        } catch {}
      }
      Start-Sleep -Milliseconds 400
    }
  }

  if (-not $health) {
    Write-StepResult 'FAIL' "Backend health endpoint http://127.0.0.1:$backendPort/api/health/database did not respond in time. Check .runtime/backend.log." Red
    if ($newlyStartedBackendPid) { Stop-Process -Id $newlyStartedBackendPid -Force -ErrorAction SilentlyContinue }
    exit 1
  }

  if ($healthHttpStatus -ne 200 -or -not $health.connected -or $health.storage_mode -ne 'mysql_connected') {
    Write-StepResult 'FAIL' "MySQL connection verification failed (HTTP $healthHttpStatus | mode: $($health.storage_mode) | error: $($health.error)). Check DB credentials in server/.env." Red
    if ($newlyStartedBackendPid) { Stop-Process -Id $newlyStartedBackendPid -Force -ErrorAction SilentlyContinue }
    exit 1
  }

  if ($health.tables_count -lt 13 -or ($health.missing_tables -and $health.missing_tables.Count -gt 0)) {
    Write-StepResult 'FAIL' "Database '$($health.database_name)' has $($health.tables_count)/13 tables. Run 'node database/migrate.js' first (missing: $($health.missing_tables -join ', '))." Red
    if ($newlyStartedBackendPid) { Stop-Process -Id $newlyStartedBackendPid -Force -ErrorAction SilentlyContinue }
    exit 1
  }

  Write-StepResult 'OK' "$($health.database_name) (latency: $($health.latency_ms) ms, mode: $($health.storage_mode))" Green
  Write-StepResult 'OK' "$($health.tables_count) database tables" Green
  $backendSuffix = if ($backendReused) { " (reused existing PID $backendPid on port $backendPort)" } else { " (port $backendPort, PID $backendPid)" }
  Write-StepResult 'OK' "Express backend$backendSuffix" Green

  # ── 7. Check Gemini AI Status (Non-blocking) ────────────────────
  $geminiStatusLabel = 'Gemini configured'
  if (-not $geminiConfigured) {
    Write-StepResult 'WARN' 'Gemini API not configured in server/.env (non-AI features remain active)' Yellow
  } else {
    try {
      $aiResp = Invoke-RestMethod -Uri "http://127.0.0.1:$backendPort/api/ai/status" -TimeoutSec 10 -ErrorAction Stop
      if ($aiResp.connected) {
        Write-StepResult 'OK' "Gemini API connected ($($aiResp.model), $($aiResp.latency_ms) ms)" Green
      } else {
        Write-StepResult 'WARN' "Gemini configured, currently unavailable ($($aiResp.error)); non-AI features remain active" Yellow
      }
    } catch {
      Write-StepResult 'WARN' 'Gemini configured, status check timed out (non-AI features remain active)' Yellow
    }
  }

  # ── 8. Start or Reuse Vite Frontend ─────────────────────────────
  $frontendChildPids = @()
  if ($frontendReused -and $frontendUrl) {
    try {
      $null = Invoke-WebRequest -Uri $frontendUrl -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
      if ($prevState.frontend.childPids) {
        $frontendChildPids = @($prevState.frontend.childPids)
      }
      Write-StepResult 'OK' "React frontend (reused existing $frontendUrl, PID $frontendPid)" Green
    } catch {
      $frontendReused = $false
      $frontendUrl = $null
    }
  }

  if (-not $frontendReused) {
    Remove-Item $FrontendOutLog, $FrontendErrLog -Force -ErrorAction SilentlyContinue
    $devCmd = if ($pkgManager -eq 'pnpm') { 'pnpm run dev' } else { 'npm run dev' }
    $fProc = Start-Process -FilePath 'cmd.exe' `
      -ArgumentList "/c $devCmd" `
      -WorkingDirectory $RootDir `
      -WindowStyle Hidden `
      -RedirectStandardOutput $FrontendOutLog `
      -RedirectStandardError $FrontendErrLog `
      -PassThru

    $frontendPid = [int]$fProc.Id
    $frontendStart = $fProc.StartTime.ToUniversalTime().ToString('o')
    $newlyStartedFrontendPid = $frontendPid

    $viteDeadline = (Get-Date).AddSeconds(30)
    while ((Get-Date) -lt $viteDeadline) {
      $fCheck = Get-Process -Id $frontendPid -ErrorAction SilentlyContinue
      if (-not $fCheck -or $fCheck.HasExited) {
        Write-StepResult 'FAIL' 'Frontend Vite server exited unexpectedly. Check .runtime/frontend.log and .runtime/frontend.err.log.' Red
        if (Test-Path $FrontendErrLog) {
          Get-Content $FrontendErrLog -Tail 15 | ForEach-Object { Write-Host "  $_" -ForegroundColor DarkRed }
        }
        if ($newlyStartedBackendPid) { Stop-Process -Id $newlyStartedBackendPid -Force -ErrorAction SilentlyContinue }
        exit 1
      }

      if (Test-Path $FrontendOutLog) {
        $rawLog = Get-Content -Path $FrontendOutLog -Raw -ErrorAction SilentlyContinue
        if ($rawLog) {
          $cleanLog = [regex]::Replace($rawLog, '\x1B\[[0-9;]*[A-Za-z]', '')
          if ($cleanLog -match 'Local:\s*(https?://[^\s\r\n]+)') {
            $detectedUrl = $Matches[1].Trim().TrimEnd('/') + '/'
            try {
              $feProbe = Invoke-WebRequest -Uri $detectedUrl -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
              if ([int]$feProbe.StatusCode -eq 200) {
                $frontendUrl = $detectedUrl.TrimEnd('/')
                break
              }
            } catch {}
          }
        }
      }
      Start-Sleep -Milliseconds 350
    }

    if (-not $frontendUrl) {
      Write-StepResult 'FAIL' 'Vite frontend did not become ready within 30 seconds. Check .runtime/frontend.log.' Red
      foreach ($cp in (Get-DescendantPids -ParentPid $frontendPid)) {
        Stop-Process -Id $cp -Force -ErrorAction SilentlyContinue
      }
      Stop-Process -Id $frontendPid -Force -ErrorAction SilentlyContinue
      if ($newlyStartedBackendPid) { Stop-Process -Id $newlyStartedBackendPid -Force -ErrorAction SilentlyContinue }
      exit 1
    }

    $frontendChildPids = @(Get-DescendantPids -ParentPid $frontendPid | ForEach-Object {
      $pObj = Get-Process -Id $_ -ErrorAction SilentlyContinue
      if ($pObj) {
        @{ pid = [int]$_; startTime = $pObj.StartTime.ToUniversalTime().ToString('o') }
      }
    } | Where-Object { $_ -ne $null })

    Write-StepResult 'OK' "React frontend ($pkgManager, $frontendUrl, PID $frontendPid)" Green
  }

  # ── 9. Open Browser Automatically (Single Tab Guarantee) ────────
  $openedThisRun = $false
  if (-not $NoBrowser -and (-not ($backendReused -and $frontendReused -and $browserAlreadyOpened))) {
    $chromeExe = Find-ChromeExecutable
    if ($chromeExe) {
      Start-Process -FilePath $chromeExe -ArgumentList $frontendUrl | Out-Null
    } else {
      Start-Process $frontendUrl | Out-Null
    }
    $openedThisRun = $true
    $browserAlreadyOpened = $true
  }

  # Save verified PID & state metadata
  $stateObj = @{
    updatedAt = (Get-Date).ToUniversalTime().ToString('o')
    backendPort = $backendPort
    frontendUrl = $frontendUrl
    browserOpened = $browserAlreadyOpened
    backend = @{
      pid = $backendPid
      startTime = $backendStart
      port = $backendPort
      log = $BackendOutLog
    }
    frontend = @{
      pid = $frontendPid
      startTime = $frontendStart
      url = $frontendUrl
      childPids = $frontendChildPids
      log = $FrontendOutLog
    }
  }
  Save-State -StateObj $stateObj

  Write-Host ""
  Write-Host "================================================================" -ForegroundColor Green
  Write-Host "   GREEN CAMPUS IS READY!                                       " -ForegroundColor Green
  Write-Host "================================================================" -ForegroundColor Green
  Write-Host "   Frontend Link : $frontendUrl" -ForegroundColor White
  Write-Host "   Backend API   : http://127.0.0.1:$backendPort" -ForegroundColor White
  Write-Host "   Database      : $dbName (MySQL 8.0)" -ForegroundColor White
  if ($openedThisRun) {
    Write-Host "   Browser       : Opened $frontendUrl" -ForegroundColor Gray
  } elseif ($backendReused -and $frontendReused) {
    Write-Host "   Browser       : Already active (no duplicate tab opened)" -ForegroundColor Gray
  }
  Write-Host "   Stop Command  : Run STOP_GREENCAMPUS.bat to shut down cleanly" -ForegroundColor Gray
  Write-Host "================================================================" -ForegroundColor Green
  Write-Host ""
} finally {
  if (-not $NoPause -and -not [Console]::IsInputRedirected) {
    Write-Host "Press any key to close this status window (GreenCampus keeps running)..." -ForegroundColor DarkGray
    try { $null = $Host.UI.RawUI.ReadKey('NoEcho,IncludeKeyDown') } catch {}
  }
}
