<#
.SYNOPSIS
    Khoi chay toan bo 6 microservices cua FinalProject-new khong can Docker.
    Nhan Enter hoac Ctrl+C de dung tat ca services.
#>
param(
    [switch]$CheckOnly,
    [switch]$Daemon
)

$ErrorActionPreference = "Stop"

# Bo qua proxy he thong cho ket noi noi bo giua Gateway va cac microservices
foreach ($var in @("http_proxy", "https_proxy", "HTTP_PROXY", "HTTPS_PROXY", "all_proxy", "ALL_PROXY")) {
    Remove-Item -Path "Env:$var" -ErrorAction SilentlyContinue
}
$env:NO_PROXY = "127.0.0.1,localhost"
$env:no_proxy = "127.0.0.1,localhost"

$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$PythonExe = "D:\venvs\FinalProject-new\Scripts\python.exe"
$LogDir = "D:\venvs\FinalProject-new\logs"

if (-not (Test-Path $PythonExe)) {
    Write-Error "Khong tim thay Python venv tai $PythonExe"
}

New-Item -ItemType Directory -Force -Path $LogDir | Out-Null

# 1. Dam bao MySQL (WAMP) dang chay
$mysqlSvc = Get-Service -Name "wampmysqld64" -ErrorAction SilentlyContinue
if ($mysqlSvc -and $mysqlSvc.Status -ne "Running") {
    Write-Host "Dang khoi dong MySQL (wampmysqld64)..." -ForegroundColor Yellow
    Start-Service -Name "wampmysqld64"
}

$services = @(
    @{ Name = "auth_service";     Module = "services.auth_service.main:app";     Port = 8001; Health = "http://127.0.0.1:8001/health" },
    @{ Name = "user_service";     Module = "services.user_service.main:app";     Port = 8002; Health = "http://127.0.0.1:8002/health" },
    @{ Name = "order_service";    Module = "services.order_service.main:app";    Port = 8003; Health = "http://127.0.0.1:8003/health" },
    @{ Name = "shipping_service"; Module = "services.shipping_service.main:app"; Port = 8004; Health = "http://127.0.0.1:8004/health" },
    @{ Name = "payment_service";  Module = "services.payment_service.main:app";  Port = 8005; Health = "http://127.0.0.1:8005/health" },
    @{ Name = "gateway";          Module = "gateway.main:app";                   Port = 8000; Health = "http://127.0.0.1:8000/health" },
    @{ Name = "frontend_service"; Module = "services.frontend_service.main:app"; Port = 8080; Health = "http://127.0.0.1:8080/" }
)

$procs = @()

try {
    Set-Location $ProjectRoot
    Write-Host "Dang khoi dong 6 services..." -ForegroundColor Cyan

    foreach ($svc in $services) {
        $outLog = Join-Path $LogDir "$($svc.Name).out.log"
        $errLog = Join-Path $LogDir "$($svc.Name).err.log"
        $args = @("-m", "uvicorn", $svc.Module, "--host", "127.0.0.1", "--port", "$($svc.Port)", "--reload")
        $p = Start-Process -FilePath $PythonExe -ArgumentList $args -WorkingDirectory $ProjectRoot `
            -RedirectStandardOutput $outLog -RedirectStandardError $errLog -WindowStyle Hidden -PassThru
        $procs += @{ Name = $svc.Name; Port = $svc.Port; Proc = $p; Health = $svc.Health }
    }

    # Cho cac service san sang (toi da 15s)
    Start-Sleep -Seconds 3
    Write-Host "`nTrang thai services:" -ForegroundColor Green
    foreach ($item in $procs) {
        $ok = $false
        for ($i = 0; $i -lt 10; $i++) {
            try {
                $resp = Invoke-WebRequest -Uri $item.Health -UseBasicParsing -TimeoutSec 2
                if ($resp.StatusCode -eq 200) { $ok = $true; break }
            } catch {
                Start-Sleep -Milliseconds 500
            }
        }
        $statusText = if ($ok) { "OK" } else { "CHUA SAN SANG (xem log tai $LogDir)" }
        $color = if ($ok) { "Green" } else { "Red" }
        Write-Host ("  - {0,-18} http://localhost:{1}  [{2}]" -f $item.Name, $item.Port, $statusText) -ForegroundColor $color
    }

    Write-Host "`nMo trinh duyet tai:" -ForegroundColor Cyan
    Write-Host "  - Frontend:    http://localhost:8080"
    Write-Host "  - API Gateway: http://localhost:8000/docs"
    Write-Host "`nLog luu tai: $LogDir"
    if ($Daemon) {
        Write-Host "Che do daemon dang chay nen..." -ForegroundColor Yellow
        while ($true) { Start-Sleep -Seconds 30 }
    } elseif (-not $CheckOnly) {
        Write-Host "Nhan Enter (hoac Ctrl+C) de dung toan bo services..." -ForegroundColor Yellow
        [void](Read-Host)
    }
}
finally {
    Write-Host "`nDang dung cac services..." -ForegroundColor Yellow
    foreach ($item in $procs) {
        if ($item.Proc -and -not $item.Proc.HasExited) {
            & taskkill /T /F /PID $item.Proc.Id 2>$null | Out-Null
        }
    }
    # Don dep them cac tien trinh uvicorn reloader con neu con sot
    Get-CimInstance Win32_Process -Filter "Name = 'python.exe'" -ErrorAction SilentlyContinue |
        Where-Object { ($_.CommandLine -like "*uvicorn*") -and (($_.CommandLine -like "*800*") -or ($_.CommandLine -like "*8080*")) } |
        ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
    Write-Host "Da dung xong." -ForegroundColor Green
}
