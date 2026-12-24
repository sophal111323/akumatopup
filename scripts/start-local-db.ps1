$pgBin = "C:\Users\ADMIN\AppData\Local\Programs\pgsql\bin"
$localDb = Join-Path $PSScriptRoot "..\.local_db"
if (Test-Path $localDb) {
    $dbDir = (Resolve-Path $localDb).Path
} else {
    $dbDir = "C:\Users\ADMIN\AppData\Local\Programs\pgsql\data"
}
$logFile = "$env:TEMP\postgres_dytopup.log"
$pidFile = Join-Path $dbDir "postmaster.pid"

if (Test-Path $pidFile) {
    $pidContent = Get-Content $pidFile -First 1
    if ($pidContent -and (Get-Process -Id ([int]$pidContent) -ErrorAction SilentlyContinue)) {
        Write-Host "PostgreSQL is already running (PID: $pidContent)."
    } else {
        Write-Host "Removing stale postmaster.pid..."
        Remove-Item $pidFile -Force -ErrorAction SilentlyContinue
    }
}

$isRunning = & "$pgBin\pg_isready.exe" -h localhost -p 5432 2>$null
if ($LASTEXITCODE -ne 0) {
    Write-Host "Starting local PostgreSQL server..."
    & "$pgBin\pg_ctl.exe" start -D $dbDir -l $logFile -w -t 15
} else {
    Write-Host "PostgreSQL is already accepting connections on port 5432."
}

# Ensure dytopup_local database exists
$dbList = & "$pgBin\psql.exe" -U postgres -h localhost -p 5432 -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='dytopup_local'" 2>$null
if ($dbList -ne "1") {
    Write-Host "Creating dytopup_local database..."
    & "$pgBin\createdb.exe" -U postgres -h localhost -p 5432 dytopup_local
    Write-Host "Database dytopup_local created."
}

Write-Host "Local PostgreSQL is ready on port 5432."
