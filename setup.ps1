$ErrorActionPreference = "Stop"

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $RootDir

Write-Host "=== Restaurant Management System - Cai dat nhanh ===" -ForegroundColor Cyan

# 1. Kiem tra cong cu toi thieu
foreach ($cmd in @("java", "node", "npm")) {
    if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) {
        Write-Error "Thieu cong cu bat buoc: '$cmd'. Vui long cai dat JDK 21+ va Node.js 20+."
    }
}

# 2. Tao file moi truong mac dinh neu chua co
if (-not (Test-Path ".env") -and (Test-Path ".env.example")) {
    Copy-Item ".env.example" ".env"
    Write-Host "[OK] Da tao .env tu .env.example" -ForegroundColor Green
}

if (-not (Test-Path "frontend\.env.local") -and (Test-Path "frontend\.env.example")) {
    Copy-Item "frontend\.env.example" "frontend\.env.local"
    Write-Host "[OK] Da tao frontend\.env.local tu frontend\.env.example" -ForegroundColor Green
}

# 3. Cai dat dependencies Frontend
Write-Host "[1/3] Dang cai dat thu vien Frontend..." -ForegroundColor Yellow
Push-Location "frontend"
npm install
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

# 4. Tai & bien dich thu vien Backend bang Maven Wrapper
Write-Host "[2/3] Dang chuan bi dependencies Backend..." -ForegroundColor Yellow
Push-Location "backend"
.\mvnw.cmd test-compile
if ($LASTEXITCODE -ne 0) { Pop-Location; exit $LASTEXITCODE }
Pop-Location

# 5. Khoi chay MySQL bang Docker Compose neu Docker dang hoat dong
Write-Host "[3/3] Kiem tra Docker MySQL..." -ForegroundColor Yellow
if (Get-Command "docker" -ErrorAction SilentlyContinue) {
    docker info *> $null
    if ($LASTEXITCODE -eq 0) {
        docker compose up -d mysql
        if ($LASTEXITCODE -eq 0) {
            Write-Host "[OK] MySQL container 'restaurant-mysql' da san sang tai localhost:3306" -ForegroundColor Green
        }
    } else {
        Write-Host "[INFO] Docker chua duoc bat. Ban co the bat Docker Desktop hoac dung MySQL 8 cuc bo." -ForegroundColor DarkYellow
    }
} else {
    Write-Host "[INFO] Khong thay Docker. Dam bao ban da cai MySQL 8 cuc bo (user: root, pass: 123456)." -ForegroundColor DarkYellow
}

Write-Host ""
Write-Host "Hoan tat cai dat! Chay '.\dev.ps1' de khoi dong he thong." -ForegroundColor Green
