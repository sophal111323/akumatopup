$pgBin = "C:\Users\ADMIN\AppData\Local\Programs\pgsql\bin"
$localDb = Join-Path $PSScriptRoot "..\.local_db"
if (Test-Path $localDb) {
    $dbDir = (Resolve-Path $localDb).Path
} else {
    $dbDir = "C:\Users\ADMIN\AppData\Local\Programs\pgsql\data"
}

Write-Host "Stopping local PostgreSQL server..."
& "$pgBin\pg_ctl.exe" stop -D $dbDir -m fast
Write-Host "Local PostgreSQL server stopped."
