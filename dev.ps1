param(
    [switch]$FrontendOnly
)

$ErrorActionPreference = "Stop"
$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RootDir

# Nap bien moi truong tu .env neu ton tai
if (Test-Path ".env") {
    Get-Content ".env" | ForEach-Object {
        $line = $_.Trim()
        if ($line -and -not $line.StartsWith("#") -and $line.Contains("=")) {
            $parts = $line.Split("=", 2)
            [System.Environment]::SetEnvironmentVariable($parts[0].Trim(), $parts[1].Trim(), "Process")
        }
    }
}

if ($FrontendOnly) {
    Write-Host "Dang khoi dong Frontend (che do mock doc lap) tai http://localhost:3000 ..." -ForegroundColor Cyan
    npm --prefix frontend run dev
    exit $LASTEXITCODE
}

# Bat MySQL bang Docker neu Docker dang chay
if (Get-Command "docker" -ErrorAction SilentlyContinue) {
    docker info *> $null
    if ($LASTEXITCODE -eq 0) {
        Write-Host "[1/3] Dang khoi dong MySQL (Docker)..." -ForegroundColor Yellow
        docker compose up -d mysql
    }
}

Write-Host "[2/3] Dang khoi dong Backend Spring Boot (http://localhost:8080/api/v1)..." -ForegroundColor Yellow
$backendJob = Start-Process -FilePath "cmd.exe" `
    -ArgumentList "/c", "cd /d `"$RootDir\backend`" && mvnw.cmd spring-boot:run -Dspring-boot.run.profiles=dev" `
    -PassThru -NoNewWindow

try {
    Write-Host "[3/3] Dang khoi dong Frontend Vite (http://localhost:3000)..." -ForegroundColor Yellow
    Write-Host "Nhan Ctrl+C de dung ca Frontend va Backend." -ForegroundColor DarkGray
    npm --prefix frontend run dev
}
finally {
    if ($backendJob -and -not $backendJob.HasExited) {
        Write-Host "Dang dung Backend (PID $($backendJob.Id))..." -ForegroundColor Yellow
        taskkill /PID $backendJob.Id /T /F *> $null
    }
}
