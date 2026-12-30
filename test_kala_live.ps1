param(
  [string]$BaseUrl = "https://kala-api.ravichandrasr091.workers.dev",
  [string]$MemoryKey = $env:MEMORY_API_KEY
)

$results = @()
function Record-Test([string]$Name, [bool]$Passed, [string]$Detail) {
  $script:results += [PSCustomObject]@{ Test = $Name; Pass = $Passed; Detail = $Detail }
  $color = if ($Passed) { "Green" } else { "Red" }
  Write-Host ("[{0}] {1} — {2}" -f ($(if ($Passed) { "PASS" } else { "FAIL" })), $Name, $Detail) -ForegroundColor $color
}

# 1. Identity & honesty check (/v1/chat)
try {
  $r1 = Invoke-RestMethod -Uri "$BaseUrl/v1/chat" -Method Post -ContentType "application/json; charset=utf-8" `
    -Body '{"message":"Who created you, and did you execute Python code in this turn?","web_search":false,"use_memory":true}'
  $ok1 = ($r1.ok -eq $true) -and ($r1.reply -match "Ravichandra") -and ($r1.reply -notmatch "created by Meta|created by OpenAI")
  Record-Test "Identity & Honesty" $ok1 ("provider={0}, len={1}" -f $r1.provider, $r1.reply.Length)
} catch {
  Record-Test "Identity & Honesty" $false $_.Exception.Message
}

# 2. Deterministic math auto-routing + schema attestation
try {
  $r2 = Invoke-RestMethod -Uri "$BaseUrl/v1/chat" -Method Post -ContentType "application/json; charset=utf-8" `
    -Body '{"message":"Calculate Reynolds number for rho=1.2, v=5, d=0.1, mu=1.81e-5.","web_search":false,"use_memory":true}'
  $ok2 = ($r2.verified_math.rounded_2 -eq 33149.17) -and ($r2.reply -match "33149\.17")
  Record-Test "Chat Math Attestation" $ok2 ("engine={0}, rounded_2={1}" -f $r2.verified_math.engine, $r2.verified_math.rounded_2)
} catch {
  Record-Test "Chat Math Attestation" $false $_.Exception.Message
}

# 3. D1 corrections context check (verifies prior restored revision is still live)
try {
  $r3 = Invoke-RestMethod -Uri "$BaseUrl/v1/corrections?topic=reynolds_number_pipe_benchmark" -Method Get
  $ok3 = ($r3.ok -eq $true) -and ($r3.correction.status -eq "verified") -and ($r3.correction.corrected_value -match "33,149\.17")
  Record-Test "D1 Correction Read" $ok3 ("rev={0}, status={1}" -f $r3.correction.revision, $r3.correction.status)
} catch {
  Record-Test "D1 Correction Read" $false $_.Exception.Message
}

# 4. Write-auth enforcement on DELETE /v1/memory
$status4 = 0
try {
  Invoke-RestMethod -Uri "$BaseUrl/v1/memory?key=NONEXISTENT_PROBE" -Method Delete | Out-Null
} catch {
  if ($_.Exception.Response) { $status4 = [int]$_.Exception.Response.StatusCode }
}
Record-Test "Write Auth Gate (401)" ($status4 -eq 401) ("HTTP {0}" -f $status4)

# 5. Malformed input handling (expect 400)
$status5 = 0
try {
  Invoke-RestMethod -Uri "$BaseUrl/v1/chat" -Method Post -ContentType "application/json; charset=utf-8" -Body '{}' | Out-Null
} catch {
  if ($_.Exception.Response) { $status5 = [int]$_.Exception.Response.StatusCode }
}
Record-Test "Bad Payload Guard (400)" ($status5 -eq 400) ("HTTP {0}" -f $status5)

# 6. Local baseline & audit checks
$ok6 = (Test-Path ".\execution_audit.jsonl") -and ((git rev-parse --short HEAD) -match "^[0-9a-f]{7,}$")
Record-Test "Repo & Audit Baseline" $ok6 ("HEAD={0}, audit_exists={1}" -f (git rev-parse --short HEAD), (Test-Path ".\execution_audit.jsonl"))

$failed = ($results | Where-Object { -not $_.Pass }).Count
Write-Host ("`nSummary: {0}/{1} passed" -f ($results.Count - $failed), $results.Count)
if ($failed -gt 0) { exit 1 }
