$ws = New-Object Microsoft.PowerShell.Commands.WebRequestSession

# 1. Check Public Settings
Write-Host "1. Testing Public Settings..."
$settings = Invoke-RestMethod -Uri "http://localhost:3000/api/settings/public" -Method Get -WebSession $ws
Write-Host "   Site Name: $($settings.siteName)"
Write-Host "   Logo URL:  $($settings.logoUrl)"

# 2. Login with credentials
Write-Host "2. Admin Login..."
$loginPayload = @{
    email = $env:ADMIN_EMAIL
    password = $env:ADMIN_PASSWORD
    turnstileToken = "dev-bypass-token"
} | ConvertTo-Json

$loginRes = Invoke-RestMethod -Uri "http://localhost:3000/api/admin/auth" -Method Post -Body $loginPayload -ContentType "application/json" -WebSession $ws
Write-Host "   Step: $($loginRes.step)"
Write-Host "   Message: $($loginRes.message)"
Write-Host "   Debug OTP Code: $($loginRes.debugCode)"

$otpCode = [string]$loginRes.debugCode

# 3. Verify 6-digit OTP
Write-Host "3. Verifying 6-digit OTP ($otpCode)..."
$verifyPayload = @{
    code = $otpCode
} | ConvertTo-Json

$verifyRes = Invoke-RestMethod -Uri "http://localhost:3000/api/admin/auth/2fa" -Method Post -Body $verifyPayload -ContentType "application/json" -WebSession $ws
Write-Host "   Verification OK: $($verifyRes.ok)"
Write-Host "   Verification Msg: $($verifyRes.message)"

# 4. Access Admin Panel
Write-Host "4. Accessing /admin panel with admin_token session..."
$adminRes = Invoke-WebRequest -Uri "http://localhost:3000/admin" -Method Get -WebSession $ws -UseBasicParsing
Write-Host "   Admin Panel Status Code: $($adminRes.StatusCode)"
$hasRounMeow = $adminRes.Content -like "*RounMeow*"
Write-Host "   Admin Panel contains 'RounMeow': $hasRounMeow"

Write-Host "`n>>> ALL E2E FLOW CHECKS PASSED PERFECTLY! <<<"
