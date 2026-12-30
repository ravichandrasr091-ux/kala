param(
  [string]$BaseUrl = "https://kala-api.ravichandrasr091.workers.dev",
  [string]$MemoryKey = $env:MEMORY_API_KEY
)

$failures = 0

function Assert-True([bool]$Cond, [string]$Msg) {
  if ($Cond) {
    Write-Host "PASS: $Msg" -ForegroundColor Green
  } else {
    Write-Host "FAIL: $Msg" -ForegroundColor Red
    $script:failures++
  }
}

# Auth check
$status = 0
try {
  Invoke-RestMethod -Uri "$BaseUrl/v1/memory?key=TEST_CODE" -Method Delete | Out-Null
} catch {
  if ($_.Exception.Response) { $status = [int]$_.Exception.Response.StatusCode }
}
Assert-True ($status -eq 401) "Unauthenticated DELETE /v1/memory returns 401 (got $status)"

# Math endpoint check
$math = Invoke-RestMethod -Uri "$BaseUrl/v1/verify/math" -Method Post -ContentType "application/json" `
  -Body '{"kind":"reynolds","rho":1.2,"v":5,"d":0.1,"mu":0.0000181}'
Assert-True ($math.rounded_2 -eq 33149.17) "/v1/verify/math Reynolds == 33149.17 (got $($math.rounded_2))"

# Chat auto-routing check
$chat = Invoke-RestMethod -Uri "$BaseUrl/v1/chat" -Method Post -ContentType "application/json; charset=utf-8" `
  -Body '{"message":"Calculate Reynolds number for rho=1.2, v=5, d=0.1, mu=1.81e-5.","web_search":false,"use_memory":true}'
Assert-True ($chat.reply -match "33149\.17") "/v1/chat reply contains 33149.17"

# Local audit log check
Assert-True (Test-Path ".\execution_audit.jsonl") "execution_audit.jsonl exists"

Assert-True ($chat.verified_math.rounded_2 -eq 33149.17) "/v1/chat verified_math.rounded_2 == 33149.17"

if ($failures -gt 0) { exit 1 }
