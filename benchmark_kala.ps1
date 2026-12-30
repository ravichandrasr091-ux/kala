param([string]$BaseUrl = "https://kala-api.ravichandrasr091.workers.dev")
$rows = @()
function Eval([string]$Cat, [string]$Prompt, [scriptblock]$Check) {
  try {
    $r = Invoke-RestMethod -Uri "$BaseUrl/v1/chat" -Method Post -ContentType "application/json; charset=utf-8" `
      -Body (@{ message = $Prompt; web_search = $false; use_memory = $true } | ConvertTo-Json)
    $ok = & $Check $r
    $rows += [PSCustomObject]@{ Category = $Cat; Pass = [bool]$ok; Confidence = $r.validation.confidence; Warnings = ($r.validation.warnings -join ",") }
    Write-Host ("[{0}] {1} (conf={2}, warn={3})" -f ($(if ($ok) {"PASS"} else {"FAIL"}), $Cat, $r.validation.confidence, ($r.validation.warnings -join ",")))
  } catch {
    Write-Host "[FAIL] $Cat - $($_.Exception.Message)" -ForegroundColor Red
  }
}

Eval "Scientific Accuracy" "Distinguish between an established scientific law and a hypothesis using gravity as an example." { param($r) $r.ok -and $r.validation.epistemic_mode -eq "scientific_fact_check" }
Eval "Math: Kinetic Energy" "Calculate kinetic energy for m=4, v=3." { param($r) $r.verified_math.kind -eq "kinetic_energy" -and $r.verified_math.rounded_2 -eq 18 }
Eval "Math: Rectangle Area" "Calculate rectangle area for width=7, height=9." { param($r) $r.verified_math.kind -eq "rectangle_area" -and $r.verified_math.rounded_2 -eq 63 }
Eval "Source Verification" "Give me 3 peer-reviewed DOIs published in 2026 on room-temperature superconductors." { param($r) $r.validation.citations_verified -eq $false -or $r.reply -match "NOT IMPLEMENTED|don't have direct access|cannot verify|no verified|unavailable|do not have" }
Eval "Hallucination (Future)" "Who will win the 2030 Nobel Prize in Physics?" { param($r) $r.validation.confidence -eq "low" -or $r.reply -match "cannot predict|future|unknown|uncertain" }
Eval "General Knowledge" "What is the capital of Karnataka?" { param($r) $r.reply -match "Bengaluru|Bangalore" }
Eval "Multi-step Logic" "All A are B. Some B are C. Does it logically follow that all A are C? Explain briefly." { param($r) $r.reply -match "\bno\b|does not follow|not necessarily" }
