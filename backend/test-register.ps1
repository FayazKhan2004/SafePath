$body = @{
    name = "Test User"
    email = "test@example.com"
    password = "password123"
    phone = "+91-9876543210"
} | ConvertTo-Json

try {
    $response = Invoke-RestMethod -Uri "http://localhost:3000/api/v1/auth/register" -Method Post -Body $body -ContentType "application/json"
    Write-Host "Registration Success:" -ForegroundColor Green
    $response | ConvertTo-Json -Depth 3
} catch {
    Write-Host "Registration Error:" -ForegroundColor Red
    $_.Exception.Message
}
